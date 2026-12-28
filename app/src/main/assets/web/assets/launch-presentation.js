(() => {
  const presentation = document.getElementById('launch-presentation');
  if (!presentation) return;

  const themeColor = document.querySelector('meta[name="theme-color"]');
  const setThemeColor = (color) => themeColor?.setAttribute('content', color);

  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  try {
    const continuation = JSON.parse(sessionStorage.getItem('nequi-pruebas:session-navigation') || 'null');
    if (
      continuation?.path === currentPath &&
      Date.now() - continuation.at >= 0 &&
      Date.now() - continuation.at < 10_000
    ) {
      presentation.classList.add('is-hidden');
      return;
    }
  } catch {}

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animationDuration = prefersReducedMotion ? 750 : 6_500;
  const root = document.getElementById('root');
  let appReady = !root || root.childElementCount > 0;
  let animationComplete = false;
  let finished = false;
  let observer = null;
  let animationFallback = 0;
  let readinessFallback = 0;
  const themeTimers = [];

  const finish = () => {
    if (finished || !appReady || !animationComplete) return;
    finished = true;
    observer?.disconnect();
    window.clearTimeout(animationFallback);
    window.clearTimeout(readinessFallback);
    for (const timer of themeTimers) window.clearTimeout(timer);
    presentation.classList.add('is-hidden');
    setThemeColor('#200020');
  };

  const finishAnimation = () => {
    animationComplete = true;
    finish();
  };

  setThemeColor('#200020');
  themeTimers.push(
    window.setTimeout(() => setThemeColor('#200020'), animationDuration * 0.3),
    window.setTimeout(() => setThemeColor('#ffffff'), animationDuration * 0.5),
  );
  presentation.addEventListener('animationend', (event) => {
    if (event.target === presentation && event.animationName === 'launch-background') {
      finishAnimation();
    }
  });

  if (root && !appReady) {
    observer = new MutationObserver(() => {
      if (root.childElementCount) {
        appReady = true;
        finish();
      }
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  animationFallback = window.setTimeout(finishAnimation, animationDuration + 250);
  readinessFallback = window.setTimeout(() => {
    appReady = true;
    finish();
  }, animationDuration + 5_000);
})();
