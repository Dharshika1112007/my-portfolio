(() => {
  const coverScreen = document.querySelector('#cover-screen');
  const bookStage = document.querySelector('#book-stage');
  const bookObject = document.querySelector('#book-object');
  const frontCover = document.querySelector('#front-cover');
  const openButton = document.querySelector('#open-journal');
  const status = document.querySelector('#cover-status');
  const portfolio = document.querySelector('#portfolio');
  const pageStage = document.querySelector('#page-stage');
  const pageCounter = document.querySelector('#page-counter');
  const previousButton = document.querySelector('#previous-page');
  const nextButton = document.querySelector('#next-page');
  const closeButton = document.querySelector('#close-book');
  const pages = Array.from(document.querySelectorAll('[data-page-content]'));
  const bookmarks = Array.from(document.querySelectorAll('.bookmark-nav [data-page]'));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phaseNames = ['phase-seal', 'phase-ribbon', 'phase-opening', 'phase-page-turn', 'phase-closing'];

  let phase = 'closed';
  let currentPage = 0;
  let opening = false;
  let pageTransitionTimer = 0;
  let queuedPage = null;
  let queuedPageMoveFocus = true;
  let timers = [];
  let tiltFrame = 0;
  let latestPointer = null;
  let dragging = null;
  let dragFrame = 0;

  function setPhase(nextPhase) {
    phase = nextPhase;
    coverScreen.classList.remove(...phaseNames);
    if (nextPhase !== 'closed') coverScreen.classList.add(`phase-${nextPhase}`);
    if (nextPhase === 'closed') coverScreen.classList.remove('is-opening');
    status.textContent = {
      closed: 'PRESS TO TURN THE FIRST PAGE',
      seal: 'The wax seal loosens…',
      ribbon: 'Unfastening the ribbon…',
      opening: 'Opening the cover…',
      'page-turn': 'Turning to the welcome page…',
      closing: 'Tucking the story away…',
    }[nextPhase] || '';
  }

  function clearTimers() {
    timers.forEach(window.clearTimeout);
    timers = [];
  }

  function schedule(callback, delay) {
    timers.push(window.setTimeout(callback, delay));
  }

  function finishOpening() {
    if (!opening) return;
    clearTimers();
    opening = false;
    if (phase !== 'page-turn') setPhase('page-turn');
    renderPage(0, false);
    portfolio.hidden = false;
    portfolio.classList.remove('is-departing');
    requestAnimationFrame(() => portfolio.classList.add('is-visible'));
    coverScreen.classList.add('is-departing');
    schedule(() => {
      coverScreen.hidden = true;
      coverScreen.classList.remove('is-departing');
      setPhase('closed');
      openButton.disabled = false;
      frontCover.disabled = false;
      closeButton.focus({ preventScroll: true });
    }, reducedMotion.matches ? 0 : 560);
  }

  function openJournal() {
    if (phase !== 'closed' || opening) return;
    opening = true;
    openButton.disabled = true;
    frontCover.disabled = true;
    coverScreen.classList.add('is-opening');

    if (reducedMotion.matches) {
      finishOpening();
      return;
    }

    setPhase('seal');
    schedule(() => setPhase('ribbon'), 450);
    schedule(() => setPhase('opening'), 820);
    schedule(() => setPhase('page-turn'), 1810);
    schedule(finishOpening, 2540);
  }

  function closeJournal() {
    if (opening || portfolio.hidden) return;
    clearTimers();
    window.clearTimeout(pageTransitionTimer);
    pageTransitionTimer = 0;
    queuedPage = null;
    pageStage.classList.remove('is-turning');
    opening = true;
    coverScreen.hidden = false;
    coverScreen.classList.remove('is-departing');
    coverScreen.classList.add('is-opening');
    portfolio.classList.add('is-departing');
    setPhase('closing');
    schedule(() => {
      portfolio.hidden = true;
      portfolio.classList.remove('is-visible', 'is-departing');
      openButton.disabled = false;
      frontCover.disabled = false;
      opening = false;
      setPhase('closed');
      openButton.focus({ preventScroll: true });
    }, reducedMotion.matches ? 0 : 560);
  }

  function revealVisibleItems(page) {
    const items = page.querySelectorAll('.reveal:not(.is-revealed)');
    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-revealed'));
      return;
    }
    items.forEach((item) => revealObserver.observe(item));
  }

  const revealObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 })
    : null;

  function renderPage(index, moveFocus = true) {
    if (opening) return;
    const boundedIndex = Math.max(0, Math.min(pages.length - 1, index));
    if (pageTransitionTimer) {
      queuedPage = boundedIndex;
      queuedPageMoveFocus = moveFocus;
      return;
    }
    if (boundedIndex === currentPage && pages[boundedIndex].classList.contains('is-active')) {
      revealVisibleItems(pages[boundedIndex]);
      return;
    }
    currentPage = boundedIndex;
    pageStage.classList.add('is-turning');

    pages.forEach((page, pageIndex) => {
      const active = pageIndex === currentPage;
      page.hidden = !active;
      page.classList.toggle('is-active', active);
      page.setAttribute('aria-hidden', String(!active));
      if (active) revealVisibleItems(page);
    });

    bookmarks.forEach((bookmark, pageIndex) => {
      if (pageIndex === currentPage) bookmark.setAttribute('aria-current', 'page');
      else bookmark.removeAttribute('aria-current');
    });

    pageCounter.textContent = `${String(currentPage + 1).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}`;
    previousButton.disabled = currentPage === 0;
    nextButton.disabled = currentPage === pages.length - 1;
    if (moveFocus) {
      const heading = pages[currentPage].querySelector('h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }

    pageTransitionTimer = window.setTimeout(() => {
      pageTransitionTimer = 0;
      pageStage.classList.remove('is-turning');
      const nextPage = queuedPage;
      const moveFocusToQueuedPage = queuedPageMoveFocus;
      queuedPage = null;
      if (nextPage !== null && nextPage !== currentPage) renderPage(nextPage, moveFocusToQueuedPage);
    }, reducedMotion.matches ? 0 : 460);
  }

  function getNavigationBasePage() {
    return queuedPage === null ? currentPage : queuedPage;
  }

  openButton.addEventListener('click', openJournal);
  frontCover.addEventListener('click', openJournal);
  closeButton.addEventListener('click', closeJournal);
  previousButton.addEventListener('click', () => renderPage(getNavigationBasePage() - 1));
  nextButton.addEventListener('click', () => renderPage(getNavigationBasePage() + 1));
  bookmarks.forEach((bookmark) => {
    bookmark.addEventListener('click', () => renderPage(Number(bookmark.dataset.page)));
  });

  document.addEventListener('keydown', (event) => {
    if (portfolio.hidden || opening) return;
    if (event.key === 'Escape') {
      closeJournal();
      return;
    }
    if (event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (event.key === 'ArrowRight') renderPage(getNavigationBasePage() + 1);
    if (event.key === 'ArrowLeft') renderPage(getNavigationBasePage() - 1);
  });

  const noteButtons = document.querySelectorAll('[data-note-toggle]');
  noteButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const note = document.getElementById(button.dataset.noteToggle);
      const openingNote = note.hidden;
      note.hidden = !openingNote;
      button.setAttribute('aria-expanded', String(openingNote));
      button.textContent = openingNote ? 'Fold the pocket ↙' : 'Lift the little pocket ↗';
    });
  });

  function setEnvelopeOpenState(envelope, isOpen) {
    envelope.classList.toggle('is-open', isOpen);
    const toggleButton = envelope.nextElementSibling;
    const sealButton = envelope.querySelector('.envelope-seal');
    toggleButton.setAttribute('aria-expanded', String(isOpen));
    toggleButton.textContent = isOpen ? 'Fold the letter' : 'Open the letter';
    sealButton.setAttribute('aria-expanded', String(isOpen));
    sealButton.setAttribute('aria-label', isOpen ? 'Letter is open' : 'Open the letter');
    sealButton.disabled = isOpen;
  }

  document.querySelectorAll('.envelope-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      const envelope = button.previousElementSibling;
      setEnvelopeOpenState(envelope, !envelope.classList.contains('is-open'));
    });
  });

  document.querySelectorAll('.envelope-seal').forEach((button) => {
    button.addEventListener('click', () => {
      const envelope = button.closest('.letter-envelope');
      setEnvelopeOpenState(envelope, !envelope.classList.contains('is-open'));
    });
  });

  const certificateLightbox = document.querySelector('#certificate-lightbox');
  const certificateLightboxTitle = document.querySelector('#certificate-lightbox-title');
  const certificateLightboxFrame = document.querySelector('#certificate-lightbox-frame');
  const certificateLightboxOpen = document.querySelector('#certificate-lightbox-open');
  const certificateLightboxClose = document.querySelector('#certificate-lightbox-close');

  document.querySelectorAll('.certificate-paper .certificate-preview').forEach((previewButton) => {
    previewButton.addEventListener('click', () => {
      const certificatePaper = previewButton.closest('.certificate-paper');
      const certificateLink = certificatePaper.querySelector('.certificate-actions a[download]');
      const title = certificatePaper.querySelector('h2 a').firstChild.textContent.trim();
      certificateLightboxTitle.textContent = title;
      certificateLightboxFrame.src = certificateLink.href;
      certificateLightboxOpen.href = certificateLink.href;
      if (typeof certificateLightbox.showModal === 'function') {
        certificateLightbox.showModal();
      } else {
        window.open(certificateLink.href, '_blank', 'noopener,noreferrer');
      }
    });
  });

  certificateLightboxClose.addEventListener('click', () => certificateLightbox.close());
  certificateLightbox.addEventListener('click', (event) => {
    if (event.target === certificateLightbox) certificateLightbox.close();
  });

  bookStage.addEventListener('pointermove', (event) => {
    if (phase !== 'closed' || event.pointerType !== 'mouse' || reducedMotion.matches) return;
    const bounds = bookStage.getBoundingClientRect();
    latestPointer = {
      x: (event.clientX - bounds.left) / bounds.width - 0.5,
      y: (event.clientY - bounds.top) / bounds.height - 0.5,
    };
    if (tiltFrame) return;
    tiltFrame = requestAnimationFrame(() => {
      bookObject.style.setProperty('--tilt-x', `${latestPointer.y * -7}deg`);
      bookObject.style.setProperty('--tilt-y', `${latestPointer.x * 9}deg`);
      bookObject.style.setProperty('--parallax-x', `${latestPointer.x * 5}px`);
      bookObject.style.setProperty('--parallax-y', `${latestPointer.y * 5}px`);
      tiltFrame = 0;
    });
  });

  bookStage.addEventListener('pointerleave', () => {
    latestPointer = null;
    if (tiltFrame) cancelAnimationFrame(tiltFrame);
    tiltFrame = 0;
    bookObject.style.setProperty('--tilt-x', '0deg');
    bookObject.style.setProperty('--tilt-y', '0deg');
    bookObject.style.setProperty('--parallax-x', '0px');
    bookObject.style.setProperty('--parallax-y', '0px');
  });

  document.addEventListener('pointerdown', (event) => {
    const sticker = event.target.closest('.draggable-sticker');
    if (!sticker || portfolio.hidden) return;
    const currentX = Number.parseFloat(sticker.dataset.dragX || '0');
    const currentY = Number.parseFloat(sticker.dataset.dragY || '0');
    dragging = {
      element: sticker,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      currentX,
      currentY,
      nextX: currentX,
      nextY: currentY,
    };
    sticker.classList.add('is-dragging');
    sticker.setPointerCapture(event.pointerId);
  });

  document.addEventListener('pointermove', (event) => {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    dragging.nextX = dragging.currentX + event.clientX - dragging.startX;
    dragging.nextY = dragging.currentY + event.clientY - dragging.startY;
    if (dragFrame) return;
    dragFrame = requestAnimationFrame(() => {
      if (!dragging) {
        dragFrame = 0;
        return;
      }
      const { element, nextX, nextY } = dragging;
      element.dataset.dragX = String(nextX);
      element.dataset.dragY = String(nextY);
      element.style.setProperty('--drag-x', `${nextX}px`);
      element.style.setProperty('--drag-y', `${nextY}px`);
      dragFrame = 0;
    });
  });

  document.addEventListener('pointerup', (event) => {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    const { element, pointerId, nextX, nextY } = dragging;
    if (dragFrame) cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    element.dataset.dragX = String(nextX);
    element.dataset.dragY = String(nextY);
    element.style.setProperty('--drag-x', `${nextX}px`);
    element.style.setProperty('--drag-y', `${nextY}px`);
    element.classList.remove('is-dragging');
    dragging = null;
    if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
  });

  document.addEventListener('pointercancel', (event) => {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    if (dragFrame) cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    dragging.element.classList.remove('is-dragging');
    dragging = null;
  });

  const dust = document.querySelector('.cover-dust');
  const dustFragment = document.createDocumentFragment();
  for (let index = 0; index < 18; index += 1) {
    const particle = document.createElement('i');
    particle.style.left = `${(index * 19 + 6) % 98}%`;
    particle.style.top = `${(index * 29 + 4) % 96}%`;
    particle.style.setProperty('--size', `${2 + (index % 3)}px`);
    particle.style.setProperty('--duration', `${5 + index * 0.35}s`);
    particle.style.setProperty('--delay', `${index * -0.5}s`);
    dustFragment.appendChild(particle);
  }
  dust.appendChild(dustFragment);
  const ambientLayer = document.querySelector('.portfolio-backdrop');
  const ambientScraps = ['ambient-paper', 'ambient-petal', 'ambient-moth', 'ambient-glimmer'];
  if (ambientLayer) {
    ambientScraps.forEach((className) => {
      if (ambientLayer.querySelector(`.${className}`)) return;
      const scrap = document.createElement('i');
      scrap.className = `ambient-scrap ${className}`;
      scrap.setAttribute('aria-hidden', 'true');
      ambientLayer.appendChild(scrap);
    });
  }
  coverScreen.classList.add('is-floating');
  renderPage(0, false);
})();
