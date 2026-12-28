(() => {
  const form = document.getElementById('wb-report');
  if (!form) return;
  const submit = form.querySelector('button[type="submit"]');
  const status = form.querySelector('[role="status"]');
  const account = form.elements.namedItem('account');
  const attachment = form.elements.namedItem('attachment');
  const remove = form.querySelector('#wb-remove');
  const fileError = form.querySelector('#wb-file-error');
  const allowed = new Map([
    ['pdf', 'application/pdf'], ['jpg', 'image/jpeg'],
    ['jpeg', 'image/jpeg'], ['png', 'image/png']
  ]);
  const show = (message, state) => {
    status.hidden = false;
    status.dataset.state = state;
    status.textContent = message;
  };
  let sending = false;
  let checking = false;
  let selection = 0;
  const updateSubmit = () => {
    submit.disabled = checking || sending || !account.value.trim() || !form.matches(':valid');
  };
  const inspectFile = async file => {
    if (!file) return '';
    if (!file.size) return 'This file is empty. Choose another file.';
    if (file.size > 3 * 1024 * 1024) return 'Choose a file of 3 MB or less.';
    const type = allowed.get(/^.+\.([^.]+)$/.exec(file.name)?.[1].toLowerCase());
    if (!type || (file.type && ![type, 'application/octet-stream'].includes(file.type))) {
      return 'Choose a PDF, JPEG or PNG file.';
    }
    if (/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|\.(?:exe|php\d*|phtml|com|cmd|bat|js|vbs|html?|svg|zip|scr|ps1)\./i.test(file.name)) {
      return 'Choose a file with a simple filename and one file extension.';
    }
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const signature = String.fromCharCode(...bytes);
    const prefixes = {'application/pdf': '%PDF-', 'image/jpeg': '\xff\xd8\xff', 'image/png': '\x89PNG\r\n\x1a\n'};
    if (!signature.startsWith(prefixes[type])) return 'The file contents do not match the file type.';
    return '';
  };
  const validateFile = async () => {
    const current = ++selection;
    const file = attachment.files[0];
    checking = true;
    updateSubmit();
    let message;
    try {
      message = attachment.files.length > 1 ? 'Choose one file only.' : await inspectFile(file);
    } catch {
      message = 'This file could not be read. Choose another file.';
    }
    if (current !== selection) return;
    checking = false;
    attachment.setCustomValidity(message);
    attachment.setAttribute('aria-invalid', String(Boolean(message)));
    fileError.textContent = message;
    remove.hidden = !file;
    updateSubmit();
  };
  attachment.addEventListener('change', validateFile);
  remove.addEventListener('click', () => {
    attachment.value = '';
    validateFile();
    attachment.focus();
  });
  form.addEventListener('reset', () => queueMicrotask(validateFile));
  form.addEventListener('input', updateSubmit);
  form.addEventListener('change', updateSubmit);
  window.addEventListener('pageshow', validateFile);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || checking || submit.disabled || !form.checkValidity()) return;
    if (!form.elements.namedItem('report_token')) {
      show('Preview only. No report was sent or saved.', 'preview');
      return;
    }
    sending = true;
    updateSubmit();
    const data = new FormData(form);
    attachment.disabled = remove.disabled = true;
    show('Sending your report…', 'pending');
    try {
      const response = await fetch(form.action, {
        method: 'POST', body: data, mode: 'same-origin',
        redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer'
      });
      const result = await response.json();
      if (response.ok && result.success === true) {
        form.reset();
        show('Thank you. Your report has been submitted.', 'success');
      } else {
        show(typeof result.data === 'string' ? result.data : 'Unable to send your report. Please try again.', 'error');
      }
    } catch {
      show('We could not confirm submission. Check your connection or use WhatsApp.', 'error');
    } finally {
      attachment.disabled = remove.disabled = false;
      sending = false;
      updateSubmit();
    }
  });
  validateFile();
})();
