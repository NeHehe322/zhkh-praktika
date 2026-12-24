(function () {
  'use strict';

  const APP_VERSION = '4';
  const PHONE_PATTERN = /^\+7 \([0-9]{3}\) [0-9]{3}-[0-9]{2}-[0-9]{2}$/;
  const FIELD_ORDER = ['serviceId', 'clientName', 'clientPhone', 'orderDate', 'orderTime', 'comment', 'agreement'];
  const shared = window.ZhkhShared;

  function isStaleDocument() {
    return document.documentElement.getAttribute('data-app-version') !== APP_VERSION;
  }

  function reloadStaleDocument() {
    if (!isStaleDocument()) {
      return false;
    }

    try {
      if (window.sessionStorage.getItem('zhkh-stale-reload') === APP_VERSION) {
        return false;
      }
      window.sessionStorage.setItem('zhkh-stale-reload', APP_VERSION);
    } catch (error) {
      return false;
    }

    const params = new URLSearchParams(window.location.search);
    params.set('_v', String(Date.now()));
    window.location.replace(window.location.pathname + '?' + params.toString());
    return true;
  }

  const state = {
    services: [],
    preselectedServiceId: shared.parseServiceId(new URLSearchParams(window.location.search).get('serviceId')),
    submitting: false
  };

  const elements = {
    form: document.getElementById('order-form'),
    service: document.getElementById('service-id'),
    clientName: document.getElementById('client-name'),
    clientPhone: document.getElementById('client-phone'),
    orderDate: document.getElementById('order-date'),
    orderTime: document.getElementById('order-time'),
    comment: document.getElementById('order-comment'),
    agreement: document.getElementById('agreement'),
    submit: document.getElementById('order-submit'),
    servicesError: document.getElementById('services-error'),
    servicesRetry: document.getElementById('services-retry'),
    formAlert: document.getElementById('form-alert'),
    toast: document.getElementById('toast'),
    toastText: document.getElementById('toast-text'),
    toastClose: document.getElementById('toast-close')
  };

  const toast = shared.createToast({
    toast: elements.toast,
    text: elements.toastText
  });

  const fields = {
    serviceId: {
      input: elements.service,
      error: document.getElementById('service-id-error')
    },
    clientName: {
      input: elements.clientName,
      error: document.getElementById('client-name-error')
    },
    clientPhone: {
      input: elements.clientPhone,
      error: document.getElementById('client-phone-error')
    },
    orderDate: {
      input: elements.orderDate,
      error: document.getElementById('order-date-error')
    },
    orderTime: {
      input: elements.orderTime,
      error: document.getElementById('order-time-error')
    },
    comment: {
      input: elements.comment,
      error: document.getElementById('order-comment-error')
    },
    agreement: {
      input: elements.agreement,
      error: document.getElementById('agreement-error')
    }
  };

  function bind(element, type, handler) {
    if (element) {
      element.addEventListener(type, handler);
    }
  }

  function inputValue(element) {
    return element ? element.value : '';
  }

  function isChecked(element) {
    return Boolean(element && element.checked);
  }

  function updateDateMin() {
    if (elements.orderDate) {
      elements.orderDate.min = shared.toDateInputValue(new Date());
    }
  }

  function updateSubmitState() {
    if (!elements.submit) {
      return;
    }

    const isDisabled = state.submitting || !elements.service || elements.service.disabled || state.services.length === 0;
    elements.submit.disabled = isDisabled;
    elements.submit.textContent = state.submitting ? 'Отправка…' : 'Отправить заявку';
  }

  function setFieldError(name, message) {
    const field = fields[name];
    if (!field || !field.input || !field.error) {
      return;
    }

    field.error.textContent = message;
    field.error.hidden = !message;

    if (message) {
      field.input.setAttribute('aria-invalid', 'true');
    } else {
      field.input.removeAttribute('aria-invalid');
    }
  }

  function clearFieldError(name) {
    setFieldError(name, '');
  }

  function clearAllErrors() {
    FIELD_ORDER.forEach(clearFieldError);
    hideFormAlert();
  }

  function showFormAlert(message) {
    if (!elements.formAlert) {
      return;
    }

    elements.formAlert.textContent = message;
    elements.formAlert.hidden = false;
  }

  function hideFormAlert() {
    if (!elements.formAlert) {
      return;
    }

    elements.formAlert.textContent = '';
    elements.formAlert.hidden = true;
  }

  function populateServices(services) {
    const fragment = document.createDocumentFragment();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Выберите услугу';
    fragment.appendChild(placeholder);

    services.forEach(function (service) {
      const option = document.createElement('option');
      option.value = String(service.serviceId);
      option.textContent = service.title;
      fragment.appendChild(option);
    });

    elements.service.replaceChildren(fragment);

    if (state.preselectedServiceId !== null) {
      const hasPreselected = Array.prototype.some.call(elements.service.options, function (option) {
        return option.value === String(state.preselectedServiceId);
      });

      if (hasPreselected) {
        elements.service.value = String(state.preselectedServiceId);
        clearFieldError('serviceId');
      }
    }
  }

  function showServicesLoading() {
    if (!elements.service) {
      return;
    }

    const loading = document.createElement('option');
    loading.value = '';
    loading.textContent = 'Загрузка услуг…';
    elements.service.replaceChildren(loading);
    elements.service.disabled = true;
    if (elements.servicesError) {
      elements.servicesError.hidden = true;
    }
  }

  function showServicesError() {
    state.services = [];

    if (!elements.service) {
      return;
    }

    const unavailable = document.createElement('option');
    unavailable.value = '';
    unavailable.textContent = 'Услуги недоступны';
    elements.service.replaceChildren(unavailable);
    elements.service.disabled = true;
    if (elements.servicesError) {
      elements.servicesError.hidden = false;
    }
  }

  async function loadServices() {
    if (!elements.service) {
      return;
    }

    showServicesLoading();
    updateSubmitState();

    try {
      if (!window.ZhkhApi) {
        throw new Error('API client is not loaded');
      }

      const services = await window.ZhkhApi.getServices();
      if (!Array.isArray(services) || services.length === 0) {
        throw new Error('Services list is empty');
      }

      state.services = services;
      populateServices(services);
      elements.service.disabled = false;
      if (elements.servicesError) {
        elements.servicesError.hidden = true;
      }
      clearFieldError('serviceId');
    } catch (error) {
      console.error('Ошибка загрузки услуг:', error);
      showServicesError();
    } finally {
      updateSubmitState();
    }
  }

  function applyPhoneMask() {
    const formatted = shared.maskPhone(elements.clientPhone.value);

    if (elements.clientPhone.value !== formatted) {
      elements.clientPhone.value = formatted;
      if (document.activeElement === elements.clientPhone) {
        const end = formatted.length;
        elements.clientPhone.setSelectionRange(end, end);
      }
    }
  }

  function applyTimeMask() {
    const input = elements.orderTime;
    const formatted = shared.maskTime(input.value);

    if (input.value !== formatted) {
      input.value = formatted;
      if (document.activeElement === input) {
        const end = formatted.length;
        input.setSelectionRange(end, end);
      }
    }
  }

  function bindMaskBackspace(input, handler, fieldName) {
    bind(input, 'keydown', function (event) {
      if (event.key !== 'Backspace' || input.selectionStart !== input.selectionEnd || input.selectionStart === 0) {
        return;
      }

      const nextValue = handler(input.value, input.selectionStart);
      if (nextValue === null) {
        return;
      }

      event.preventDefault();
      input.value = nextValue;
      input.setSelectionRange(nextValue.length, nextValue.length);
      clearFieldError(fieldName);
    });
  }

  function validateForm() {
    const errors = {};
    const serviceId = Number(inputValue(elements.service));

    if (!serviceId || !Number.isInteger(serviceId) || serviceId <= 0) {
      errors.serviceId = 'Выберите услугу.';
    }

    const clientName = inputValue(elements.clientName).trim();
    if (!clientName) {
      errors.clientName = 'Укажите ФИО.';
    } else if (clientName.length > 100) {
      errors.clientName = 'ФИО не должно превышать 100 символов.';
    }

    const clientPhone = inputValue(elements.clientPhone).trim();
    if (!clientPhone) {
      errors.clientPhone = 'Укажите телефон.';
    } else if (!PHONE_PATTERN.test(clientPhone)) {
      errors.clientPhone = 'Телефон должен быть в формате +7 (999) 123-45-67.';
    }

    const dateValue = inputValue(elements.orderDate);
    const timeValue = inputValue(elements.orderTime).trim();
    const date = shared.parseDateValue(dateValue);
    const time = shared.parseTimeValue(timeValue);

    if (!dateValue) {
      errors.orderDate = 'Укажите дату.';
    } else if (!date) {
      errors.orderDate = 'Укажите корректную дату.';
    }

    if (!timeValue) {
      errors.orderTime = 'Укажите время.';
    } else if (!time) {
      errors.orderTime = 'Укажите время в формате ЧЧ:ММ (00:00–23:59).';
    }

    if (date && time) {
      const dateTime = shared.combineDateTime(date, time);

      if (dateTime.getTime() <= Date.now()) {
        if (dateValue === shared.toDateInputValue(new Date())) {
          errors.orderTime = 'Время не может быть в прошлом.';
        } else {
          errors.orderDate = 'Дата и время не могут быть в прошлом.';
        }
      }
    }

    const comment = inputValue(elements.comment).trim();
    if (comment.length > 500) {
      errors.comment = 'Комментарий не должен превышать 500 символов.';
    }

    if (!isChecked(elements.agreement)) {
      errors.agreement = 'Подтвердите согласие с условиями соглашения.';
    }

    return errors;
  }

  function focusField(name) {
    const field = fields[name];
    if (field && field.input) {
      field.input.focus();
    }
  }

  function showValidationErrors(errors) {
    let firstInvalid = null;

    FIELD_ORDER.forEach(function (name) {
      const message = errors[name] || '';
      setFieldError(name, message);
      if (message && !firstInvalid) {
        firstInvalid = name;
      }
    });

    if (firstInvalid) {
      focusField(firstInvalid);
    }
  }

  function applyServerErrors(payload) {
    const errors = payload && payload.errors;
    let hasFieldError = false;

    if (errors && typeof errors === 'object') {
      FIELD_ORDER.forEach(function (name) {
        const messages = errors[name];
        if (Array.isArray(messages) && messages.length > 0) {
          setFieldError(name, String(messages[0]));
          hasFieldError = true;
        }
      });
    }

    if (hasFieldError) {
      const firstInvalid = FIELD_ORDER.find(function (name) {
        const field = fields[name];
        return Boolean(field && field.input) && field.input.getAttribute('aria-invalid') === 'true';
      });

      if (firstInvalid) {
        focusField(firstInvalid);
      }
      return;
    }

    const fallback = payload && (payload.detail || payload.title)
      ? String(payload.detail || payload.title)
      : 'Не удалось отправить заявку. Проверьте правильность заполнения формы.';
    showFormAlert(fallback);
  }

  function buildPayload() {
    const comment = inputValue(elements.comment).trim();

    return {
      serviceId: Number(inputValue(elements.service)),
      clientName: inputValue(elements.clientName).trim(),
      clientPhone: inputValue(elements.clientPhone).trim(),
      orderDate: inputValue(elements.orderDate) + 'T' + inputValue(elements.orderTime).trim() + ':00',
      comment: comment || null
    };
  }

  function resetForm() {
    if (elements.form) {
      elements.form.reset();
    }
    clearAllErrors();
    updateDateMin();
    if (elements.service) {
      const placeholder = elements.service.querySelector('option[value=""]');
      if (placeholder) {
        placeholder.selected = true;
      }
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (state.submitting || !elements.service || elements.service.disabled || state.services.length === 0) {
      return;
    }

    clearAllErrors();
    updateDateMin();

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      showValidationErrors(errors);
      return;
    }

    state.submitting = true;
    updateSubmitState();

    try {
      if (!window.ZhkhApi) {
        throw new Error('API client is not loaded');
      }

      const order = await window.ZhkhApi.createOrder(buildPayload());
      const orderNumber = order && order.orderId ? ' №' + order.orderId : '';
      toast.show('Заявка' + orderNumber + ' успешно отправлена. Мы свяжемся с вами для подтверждения.');
      resetForm();
    } catch (error) {
      console.error('Ошибка отправки заявки:', error);

      if (error && error.name === 'ApiError' && error.status === 400 && error.payload) {
        applyServerErrors(error.payload);
      } else if (error && error.name === 'ApiError' && error.status === 0) {
        showFormAlert('Не удалось подключиться к серверу. Проверьте, что backend запущен, и попробуйте ещё раз.');
      } else {
        showFormAlert('Не удалось отправить заявку. Попробуйте ещё раз.');
      }
    } finally {
      state.submitting = false;
      updateSubmitState();
    }
  }

  if (reloadStaleDocument()) {
    return;
  }

  updateDateMin();
  loadServices();

  bind(elements.service, 'change', function () {
    clearFieldError('serviceId');
    hideFormAlert();
  });

  bind(elements.clientName, 'input', function () {
    clearFieldError('clientName');
    hideFormAlert();
  });

  bindMaskBackspace(elements.clientPhone, shared.phoneBackspace, 'clientPhone');

  bind(elements.clientPhone, 'input', function () {
    applyPhoneMask();
    clearFieldError('clientPhone');
    hideFormAlert();
  });

  bind(elements.orderDate, 'focus', updateDateMin);
  bind(elements.orderDate, 'input', function () {
    clearFieldError('orderDate');
    clearFieldError('orderTime');
    hideFormAlert();
  });

  bindMaskBackspace(elements.orderTime, shared.timeBackspace, 'orderTime');

  bind(elements.orderTime, 'input', function () {
    applyTimeMask();
    clearFieldError('orderTime');
    clearFieldError('orderDate');
    hideFormAlert();
  });

  bind(elements.comment, 'input', function () {
    clearFieldError('comment');
    hideFormAlert();
  });

  bind(elements.agreement, 'change', function () {
    clearFieldError('agreement');
    hideFormAlert();
  });

  bind(elements.form, 'submit', handleSubmit);
  bind(elements.servicesRetry, 'click', loadServices);
  bind(elements.toastClose, 'click', toast.hide);
})();
