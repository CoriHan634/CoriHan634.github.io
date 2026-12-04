// Bootstrap 处理菜单和项目轮播，这里补上页内跳转等细节。
(() => {
  const menu = document.getElementById("main-navigation");
  const navLinks = document.querySelectorAll(".navbar .nav-link");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 手机菜单先收起，再跳到对应区块。
  navLinks.forEach((link) =>
    link.addEventListener("click", (event) => {
      if (menu.classList.contains("show") && window.bootstrap) {
        // 等菜单高度稳定，避免跳转位置被挤偏。
        event.preventDefault();
        menu.addEventListener(
          "hidden.bs.collapse",
          () => {
            const target = document.querySelector(link.hash);
            if (!target) return;
            history.pushState(null, "", link.hash);
            target.setAttribute("tabindex", "-1");
            target.focus({ preventScroll: true });
            target.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
          },
          { once: true },
        );
        bootstrap.Collapse.getOrCreateInstance(menu, { toggle: false }).hide();
      }
    }),
  );

  // Skills 桌面竖排、手机横排，读屏方向跟着布局走。
  const skillsTabs = document.getElementById("skills-tabs");
  if (skillsTabs) {
    const skillsDesktop = window.matchMedia("(min-width: 768px)");
    function updateSkillsOrientation() {
      skillsTabs.setAttribute("aria-orientation", skillsDesktop.matches ? "vertical" : "horizontal");
    }
    updateSkillsOrientation();
    skillsDesktop.addEventListener("change", updateSkillsOrientation);
  }

  // 外层轮播关闭方向键，避免和项目里的 Tabs 抢按键。
  const showcase = document.getElementById("projects-carousel");
  if (showcase && window.bootstrap) {
    const slides = Array.from(showcase.querySelectorAll(":scope > .carousel-inner > .carousel-item"));
    const pageButtons = showcase.querySelectorAll(".project-pagination button");
    const counter = document.getElementById("project-count");
    const projectCarousel = bootstrap.Carousel.getOrCreateInstance(showcase, {
      interval: false,
      ride: false,
      keyboard: false,
      touch: true,
    });
    let focusInsideOutgoingSlide = false;
    showcase.addEventListener("slide.bs.carousel", (event) => {
      focusInsideOutgoingSlide = slides[event.from].contains(document.activeElement);
    });
    showcase.addEventListener("slid.bs.carousel", (event) => {
      pageButtons.forEach((button, index) => {
        button.closest(".page-item").classList.toggle("active", index === event.to);
        if (index === event.to) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      });
      counter.textContent = `Project ${event.to + 1} of ${slides.length}: ${slides[event.to].dataset.projectName}`;
      // 焦点如果还在旧项目里，就移到新标题。
      if (focusInsideOutgoingSlide) slides[event.to].querySelector("h3").focus({ preventScroll: true });
    });
    // 地址带项目锚点时，先切到对应卡片。
    function revealLinkedProject() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !showcase.contains(target)) return;
      const slide = target.closest(".carousel-item");
      if (slide) projectCarousel.to(slides.indexOf(slide));
    }
    window.addEventListener("hashchange", revealLinkedProject);
    revealLinkedProject();
  }

  // 图库保留原生横滑，短线按钮也能切图。
  document.querySelectorAll(".swipe-gallery").forEach((gallery) => {
    const track = gallery.querySelector(".gallery-track");
    const pages = track.querySelectorAll(".gallery-page");
    const indicators = gallery.querySelectorAll(".gallery-dot");
    const status = gallery.querySelector(".gallery-status");
    let current = 0;
    let scrollUpdateQueued = false;
    function updateIndicator() {
      if (!track.clientWidth) return;
      current = Math.max(0, Math.min(pages.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
      indicators.forEach((button, index) => {
        button.classList.toggle("active", index === current);
        if (index === current) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      });
      status.textContent = pages[current].getAttribute("aria-label");
    }
    function showImage(index, animate = true) {
      track.scrollTo({
        left: track.clientWidth * index,
        behavior: animate && !reducedMotion.matches ? "smooth" : "instant",
      });
    }
    indicators.forEach((button, index) => button.addEventListener("click", () => showImage(index)));
    track.addEventListener(
      "scroll",
      () => {
        if (scrollUpdateQueued) return;
        scrollUpdateQueued = true;
        requestAnimationFrame(() => {
          updateIndicator();
          scrollUpdateQueued = false;
        });
      },
      { passive: true },
    );
    track.addEventListener("keydown", (event) => {
      // 只接收图库本身的按键，不抢图片链接的焦点。
      if (event.target !== track) return;
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      let next = event.key === "ArrowRight" ? current + 1 : current - 1;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = pages.length - 1;
      showImage(Math.max(0, Math.min(pages.length - 1, next)));
    });
    // 图库手势留在图库里，不带动外层项目。
    ["pointerdown", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend"].forEach((name) => {
      track.addEventListener(name, (event) => event.stopPropagation(), { passive: true });
    });
    // 窗口宽度变化或标签页重新显示时，留在当前图片。
    if ("ResizeObserver" in window) {
      let previousWidth = 0;
      new ResizeObserver(() => {
        if (track.clientWidth && track.clientWidth !== previousWidth) {
          previousWidth = track.clientWidth;
          showImage(current, false);
        }
      }).observe(track);
    }
  });

  if (!("IntersectionObserver" in window)) return;

  // 内容进入视口后显示一次，不反复播放。
  const revealElements = document.querySelectorAll(".reveal");
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove("is-pending");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 },
  );

  if (!reducedMotion.matches) {
    document.body.classList.add("motion-enabled");
    revealElements.forEach((element) => {
      element.classList.add("is-pending");
      revealObserver.observe(element);
    });
  }
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) {
      revealElements.forEach((element) => element.classList.remove("is-pending"));
      revealObserver.disconnect();
    }
  });

  // 用导航下方的阅读位置判断当前区块。
  const sections = document.querySelectorAll("main > section");
  let navigationUpdateQueued = false;
  function updateNavigation() {
    const readingLine = Math.min(160, window.innerHeight * 0.3);
    let currentSection = sections[0];
    sections.forEach((section) => {
      if (section.getBoundingClientRect().top <= readingLine) currentSection = section;
    });
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      currentSection = sections[sections.length - 1];
    }
    navLinks.forEach((link) => {
      if (link.hash === `#${currentSection.id}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    navigationUpdateQueued = false;
  }
  // 同一帧只更新一次导航。
  function scheduleNavigationUpdate() {
    if (navigationUpdateQueued) return;
    navigationUpdateQueued = true;
    window.requestAnimationFrame(updateNavigation);
  }
  window.addEventListener("scroll", scheduleNavigationUpdate, { passive: true });
  window.addEventListener("resize", scheduleNavigationUpdate);
  updateNavigation();
})();
