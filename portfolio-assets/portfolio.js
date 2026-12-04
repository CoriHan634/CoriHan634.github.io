// 与课堂练习相同，Bootstrap 负责导航栏折叠与手动轮播。
// 本文件只添加渐进增强功能，核心内容仍保留在 HTML 中。
(() => {
  const menu = document.getElementById("main-navigation");
  const navLinks = document.querySelectorAll(".navbar .nav-link");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 在小屏幕上点击页内链接后，关闭 Bootstrap 导航菜单。
  navLinks.forEach((link) =>
    link.addEventListener("click", (event) => {
      if (menu.classList.contains("show") && window.bootstrap) {
        // 等待菜单收起、高度稳定后，再计算锚点位置。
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

  // 分类在桌面竖排、小屏横排；同步读屏方向，切换行为仍由 Bootstrap Tabs 处理。
  const skillsTabs = document.getElementById("skills-tabs");
  if (skillsTabs) {
    const skillsDesktop = window.matchMedia("(min-width: 768px)");
    function updateSkillsOrientation() {
      skillsTabs.setAttribute("aria-orientation", skillsDesktop.matches ? "vertical" : "horizontal");
    }
    updateSkillsOrientation();
    skillsDesktop.addEventListener("change", updateSkillsOrientation);
  }

  // 外层轮播只切换项目；内部标签页由 Bootstrap 独立处理方向键。
  const showcase = document.getElementById("projects-carousel");
  if (showcase && window.bootstrap) {
    const slides = Array.from(showcase.querySelectorAll(":scope > .carousel-inner > .carousel-item"));
    const pageButtons = Array.from(showcase.querySelectorAll(".project-pagination button"));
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
      // 如滑动前焦点位于旧项目内部，切换后将焦点交给新项目标题。
      if (focusInsideOutgoingSlide) slides[event.to].querySelector("h3").focus({ preventScroll: true });
    });
    // 保留项目锚点：直接打开某个项目地址时，先显示对应的轮播画面。
    function revealLinkedProject() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !showcase.contains(target)) return;
      const slide = target.closest(".carousel-item");
      if (slide) projectCarousel.to(slides.indexOf(slide));
    }
    window.addEventListener("hashchange", revealLinkedProject);
    revealLinkedProject();
  }

  // 浏览器原生横向滚动支持触控板；短线指示器同时兼顾鼠标和键盘。
  document.querySelectorAll(".swipe-gallery").forEach((gallery) => {
    const track = gallery.querySelector(".gallery-track");
    const pages = Array.from(track.querySelectorAll(".gallery-page"));
    const indicators = Array.from(gallery.querySelectorAll(".gallery-dot"));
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
      // 只处理图库容器的按键，避免图片链接焦点留在上一张图上。
      if (event.target !== track) return;
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      let next = event.key === "ArrowRight" ? current + 1 : current - 1;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = pages.length - 1;
      showImage(Math.max(0, Math.min(pages.length - 1, next)));
    });
    // 不阻止浏览器默认滑动，只阻止图库手势传给外层 Bootstrap 轮播。
    ["pointerdown", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend"].forEach((name) => {
      track.addEventListener(name, (event) => event.stopPropagation(), { passive: true });
    });
    // 隐藏标签页重新显示及窗口变化后，仍对齐到同一张图。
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

  // 仅执行一次轻微的入场动画；只有浏览器支持观察器时，才暂时隐藏待进入视口的内容。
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

  // 根据固定导航下方的阅读位置更新下划线；避免百分比观察范围在宽屏上失效。
  const sections = Array.from(document.querySelectorAll("main > section"));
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
  // 每帧最多更新一次，减少滚动时重复读取布局的次数。
  function scheduleNavigationUpdate() {
    if (navigationUpdateQueued) return;
    navigationUpdateQueued = true;
    window.requestAnimationFrame(updateNavigation);
  }
  window.addEventListener("scroll", scheduleNavigationUpdate, { passive: true });
  window.addEventListener("resize", scheduleNavigationUpdate);
  updateNavigation();
})();
