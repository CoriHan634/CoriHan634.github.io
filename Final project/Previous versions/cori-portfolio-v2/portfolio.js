// 与课堂练习相同，Bootstrap 负责导航栏折叠与手动轮播。
// 本文件只添加渐进增强功能，核心内容仍保留在 HTML 中。
(() => {
  const menu = document.getElementById('main-navigation');
  const navLinks = document.querySelectorAll('.navbar .nav-link');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const carousel = document.getElementById('movesafe-carousel');
  if (carousel && window.bootstrap) {
    bootstrap.Carousel.getOrCreateInstance(carousel, { interval: false, ride: false });
  }

  // 在小屏幕上点击页内链接后，关闭 Bootstrap 导航菜单。
  navLinks.forEach(link => link.addEventListener('click', event => {
    if (menu.classList.contains('show') && window.bootstrap) {
      // 等待菜单收起、高度稳定后，再计算锚点位置。
      event.preventDefault();
      menu.addEventListener('hidden.bs.collapse', () => {
        const target = document.querySelector(link.hash);
        if (!target) return;
        history.pushState(null, '', link.hash);
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
      }, { once: true });
      bootstrap.Collapse.getOrCreateInstance(menu, { toggle: false }).hide();
    }
  }));

  if (!('IntersectionObserver' in window)) return;

  // 仅执行一次轻微的入场动画；只有浏览器支持观察器时，才暂时隐藏待进入视口的内容。
  const revealElements = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.remove('is-pending');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  if (!reducedMotion.matches) {
    document.body.classList.add('motion-enabled');
    revealElements.forEach(element => {
      element.classList.add('is-pending');
      revealObserver.observe(element);
    });
  }
  reducedMotion.addEventListener('change', event => {
    if (event.matches) {
      revealElements.forEach(element => element.classList.remove('is-pending'));
      revealObserver.disconnect();
    }
  });

  // 根据固定导航下方的阅读位置更新下划线；避免百分比观察范围在宽屏上失效。
  const sections = Array.from(document.querySelectorAll('main > section'));
  let navigationUpdateQueued = false;
  function updateNavigation() {
    const readingLine = Math.min(160, window.innerHeight * 0.3);
    let currentSection = sections[0];
    sections.forEach(section => {
      if (section.getBoundingClientRect().top <= readingLine) currentSection = section;
    });
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      currentSection = sections[sections.length - 1];
    }
    navLinks.forEach(link => {
      if (link.hash === `#${currentSection.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    navigationUpdateQueued = false;
  }
  // 每帧最多更新一次，减少滚动时重复读取布局的次数。
  function scheduleNavigationUpdate() {
    if (navigationUpdateQueued) return;
    navigationUpdateQueued = true;
    window.requestAnimationFrame(updateNavigation);
  }
  window.addEventListener('scroll', scheduleNavigationUpdate, { passive: true });
  window.addEventListener('resize', scheduleNavigationUpdate);
  updateNavigation();
})();
