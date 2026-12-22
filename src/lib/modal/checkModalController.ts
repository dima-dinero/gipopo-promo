import { prefersReducedMotion } from '../motion/motionTokens';

export type ModalScreen = 'check' | 'success' | 'login';
export type CheckSourceTab = 'retail' | 'marketplace';

const SOURCE_COPY: Record<
  CheckSourceTab,
  { title: string; hint: string; demoFile: string; badge: string }
> = {
  retail: {
    title: 'Перетащите фото чека или выберите файл',
    hint: 'Фото чека с\u00A0QR-кодом · JPG, PNG, PDF',
    demoFile: 'receipt_gipopo_qr_2026.jpg',
    badge: 'Бумажный чек · QR',
  },
  marketplace: {
    title: 'Прикрепите электронный чек Ozon / Wildberries',
    hint: 'PDF из\u00A0заказа или скриншот с\u00A0QR-кодом',
    demoFile: 'ozon_order_gipopo_junior.pdf',
    badge: 'Ozon / Wildberries',
  },
};

function formatPhoneInput(raw: string, isDeleting = false): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';

  const normalized =
    digits[0] === '8' || digits[0] === '7' ? digits.slice(1) : digits;

  if (isDeleting && normalized.length === 0) return '';

  let out = '+7';
  if (normalized.length > 0) out += ` (${normalized.slice(0, 3)}`;
  if (normalized.length > 3) out += `) ${normalized.slice(3, 6)}`;
  if (normalized.length > 6) out += `-${normalized.slice(6, 8)}`;
  if (normalized.length > 8) out += `-${normalized.slice(8, 10)}`;
  return out;
}

function generateTicketCode(): string {
  const num = String(Math.floor(420 + Math.random() * 540)).padStart(4, '0');
  return `GP-2026-${num}`;
}

let bound = false;

export function initCheckModal(): void {
  if (bound || typeof document === 'undefined') return;

  const modal = document.getElementById('check-modal');
  if (!modal) return;
  bound = true;

  const modalCard = modal.querySelector<HTMLElement>('.check-modal__card');
  const screens = Array.from(
    modal.querySelectorAll<HTMLElement>('[data-modal-screen]'),
  );
  const sourceTabs = Array.from(
    modal.querySelectorAll<HTMLButtonElement>('[data-check-source]'),
  );
  const dropzone = modal.querySelector<HTMLElement>('[data-check-dropzone]');
  const fileInput = modal.querySelector<HTMLInputElement>('[data-check-file]');
  const dropTitle = modal.querySelector<HTMLElement>('[data-drop-title]');
  const dropHint = modal.querySelector<HTMLElement>('[data-drop-hint]');
  const fileChip = modal.querySelector<HTMLElement>('[data-file-chip]');
  const fileNameEl = modal.querySelector<HTMLElement>('[data-file-name]');
  const clearFileBtn = modal.querySelector<HTMLButtonElement>('[data-clear-file]');
  const demoFillBtn = modal.querySelector<HTMLButtonElement>('[data-fill-demo-check]');
  const checkForm = modal.querySelector<HTMLFormElement>('[data-check-form]');
  const checkPhone = modal.querySelector<HTMLInputElement>('[data-check-phone]');
  const checkError = modal.querySelector<HTMLElement>('[data-check-error]');

  const ticketCodeEl = modal.querySelector<HTMLElement>('[data-ticket-code]');
  const ticketSourceEl = modal.querySelector<HTMLElement>('[data-ticket-source]');
  const ticketFileEl = modal.querySelector<HTMLElement>('[data-ticket-file]');
  const successStamp = modal.querySelector<HTMLElement>('[data-success-stamp]');

  const loginForm = modal.querySelector<HTMLFormElement>('[data-login-form]');
  const loginPhone = modal.querySelector<HTMLInputElement>('[data-login-phone]');
  const loginStatus = modal.querySelector<HTMLElement>('[data-login-status]');

  let activeSource: CheckSourceTab = 'retail';
  let attachedFileName = '';
  let closeTimer: number | null = null;
  let lastTrigger: HTMLElement | null = null;

  const setError = (msg: string) => {
    if (!checkError) return;
    checkError.textContent = msg;
    checkError.hidden = msg.length === 0;
  };

  const syncFileUI = () => {
    const hasFile = attachedFileName.length > 0;
    dropzone?.classList.toggle('has-file', hasFile);
    if (fileChip) fileChip.hidden = !hasFile;
    if (fileNameEl) fileNameEl.textContent = attachedFileName;
    if (hasFile) setError('');
  };

  const setSourceTab = (next: CheckSourceTab) => {
    activeSource = next;
    const copy = SOURCE_COPY[next];

    sourceTabs.forEach((btn) => {
      const isMatch = btn.dataset.checkSource === next;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    if (dropTitle) dropTitle.textContent = copy.title;
    if (dropHint) dropHint.textContent = copy.hint;
  };

  const setScreen = (screen: ModalScreen) => {
    modal.dataset.activeScreen = screen;
    screens.forEach((el) => {
      const match = el.dataset.modalScreen === screen;
      el.hidden = !match;
      el.classList.toggle('is-active', match);
    });

    if (screen === 'success' && successStamp) {
      successStamp.classList.remove('is-stamped');
      void successStamp.offsetWidth;
      successStamp.classList.add('is-stamped');
    }
  };

  const resetCheckFlow = () => {
    attachedFileName = '';
    if (fileInput) fileInput.value = '';
    syncFileUI();
    setError('');
    if (loginStatus) {
      loginStatus.hidden = true;
      loginStatus.textContent = '';
    }
  };

  const openModal = (mode: 'check' | 'login' = 'check', trigger?: HTMLElement | null) => {
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }

    lastTrigger = trigger ?? null;
    resetCheckFlow();
    setSourceTab(activeSource);
    setScreen(mode === 'login' ? 'login' : 'check');

    modal.hidden = false;
    window.dispatchEvent(new CustomEvent('gp:scroll-lock', { detail: { locked: true } }));

    if (prefersReducedMotion()) {
      modal.classList.add('is-open');
      modalCard?.focus({ preventScroll: true });
    } else {
      window.requestAnimationFrame(() => {
        modal.classList.add('is-open');
        modalCard?.focus({ preventScroll: true });
      });
    }
  };

  const closeModal = () => {
    if (modal.hidden || closeTimer !== null) return;
    modal.classList.remove('is-open');
    window.dispatchEvent(new CustomEvent('gp:scroll-lock', { detail: { locked: false } }));

    const finalize = () => {
      modal.hidden = true;
      closeTimer = null;
      if (lastTrigger?.isConnected) {
        lastTrigger.focus();
      }
      lastTrigger = null;
    };

    if (prefersReducedMotion()) {
      finalize();
    } else {
      closeTimer = window.setTimeout(finalize, 280);
    }
  };

  // Source tabs (Retail QR vs Ozon / WB)
  sourceTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.checkSource === 'marketplace' ? 'marketplace' : 'retail';
      setSourceTab(next);
    });
  });

  // File input & Drag-and-drop
  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) {
      attachedFileName = file.name;
      syncFileUI();
    }
  });

  if (dropzone) {
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const file = (e as DragEvent).dataTransfer?.files?.[0];
      if (file) {
        attachedFileName = file.name;
        syncFileUI();
      }
    });
  }

  clearFileBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    attachedFileName = '';
    if (fileInput) fileInput.value = '';
    syncFileUI();
  });

  demoFillBtn?.addEventListener('click', () => {
    const copy = SOURCE_COPY[activeSource];
    attachedFileName = copy.demoFile;
    if (checkPhone && checkPhone.value.trim().length < 6) {
      checkPhone.value = '+7 (916) 482-19-05';
    }
    syncFileUI();
  });

  // Live phone mask (handles backspace cleanly without trapping on punctuation)
  [checkPhone, loginPhone].forEach((input) => {
    input?.addEventListener('input', (event) => {
      const inputEvent = event as InputEvent;
      const isDeleting = inputEvent.inputType?.startsWith('delete') ?? false;
      const formatted = formatPhoneInput(input.value, isDeleting);
      input.value = formatted;
    });
  });

  // Submit check -> transition to Boarding Pass Success screen
  checkForm?.addEventListener('submit', (e) => {
    e.preventDefault();

    if (!attachedFileName) {
      setError('Прикрепите фото/PDF чека или нажмите «Заполнить демо-чеком»');
      return;
    }

    const digits = (checkPhone?.value || '').replace(/\D/g, '');
    if (digits.length > 0 && digits.length < 11) {
      setError('Проверьте номер телефона — нужно 11 цифр');
      checkPhone?.focus();
      return;
    }

    setError('');
    if (ticketCodeEl) ticketCodeEl.textContent = generateTicketCode();
    if (ticketSourceEl) ticketSourceEl.textContent = SOURCE_COPY[activeSource].badge;
    if (ticketFileEl) ticketFileEl.textContent = attachedFileName;

    setScreen('success');
  });

  // Login form (demo SMS feedback)
  loginForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const digits = (loginPhone?.value || '').replace(/\D/g, '');
    if (digits.length < 11) {
      if (loginStatus) {
        loginStatus.textContent = 'Введите полный номер телефона в формате +7 (999) 000-00-00';
        loginStatus.dataset.tone = 'warn';
        loginStatus.hidden = false;
      }
      loginPhone?.focus();
      return;
    }

    if (loginStatus) {
      loginStatus.textContent = `Демо-код отправлен на ${loginPhone?.value} — личный кабинет активен после старта акции`;
      loginStatus.dataset.tone = 'ok';
      loginStatus.hidden = false;
    }
  });

  // Delegated open/close/switch triggers
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const opener = target.closest<HTMLElement>('[data-open-check-modal]');
    if (opener) {
      const mode = opener.dataset.modalMode === 'login' ? 'login' : 'check';
      openModal(mode, opener);
      return;
    }

    if (target.closest('[data-close-check-modal]')) {
      closeModal();
      return;
    }

    const switcher = target.closest<HTMLElement>('[data-switch-modal-screen]');
    if (switcher) {
      const next = switcher.dataset.switchModalScreen;
      if (next === 'check') {
        resetCheckFlow();
        setScreen('check');
      } else if (next === 'login') {
        setScreen('login');
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) {
      closeModal();
    }
  });
}
