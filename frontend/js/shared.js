(function (root) {
  'use strict';

  const TOAST_DURATION = 5000;

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function toDateInputValue(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function parseDateValue(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);

    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return null;
    }

    return date;
  }

  function parseTimeValue(value) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
    if (!match) {
      return null;
    }

    return { hours: Number(match[1]), minutes: Number(match[2]) };
  }

  function combineDateTime(date, time) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.hours, time.minutes);
  }

  function parseServiceId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
  }

  function formatPhoneDigits(rawDigits) {
    let digits = rawDigits;

    if (!digits) {
      return '';
    }

    if (digits.charAt(0) === '8') {
      digits = '7' + digits.slice(1);
    }

    if (digits.charAt(0) !== '7') {
      digits = '7' + digits;
    }

    digits = digits.slice(0, 11);
    const rest = digits.slice(1);

    if (!rest) {
      return '+7';
    }

    let result = '+7 (' + rest.slice(0, 3);

    if (rest.length >= 3) {
      result += ')';
    }

    if (rest.length > 3) {
      result += ' ' + rest.slice(3, 6);
    }

    if (rest.length > 6) {
      result += '-' + rest.slice(6, 8);
    }

    if (rest.length > 8) {
      result += '-' + rest.slice(8, 10);
    }

    return result;
  }

  function maskPhone(rawValue) {
    return formatPhoneDigits(String(rawValue == null ? '' : rawValue).replace(/\D/g, ''));
  }

  function phoneBackspace(value, cursor) {
    if (cursor <= 0) {
      return null;
    }

    const beforeCursor = value.slice(0, cursor);

    if (/[0-9]/.test(beforeCursor.charAt(beforeCursor.length - 1))) {
      return null;
    }

    const digitsBefore = beforeCursor.replace(/\D/g, '').length;
    const allDigits = value.replace(/\D/g, '');
    const nextDigits = allDigits.slice(0, Math.max(0, digitsBefore - 1)) + allDigits.slice(digitsBefore);
    return formatPhoneDigits(nextDigits);
  }

  function formatTimeDigits(digits) {
    if (!digits) {
      return '';
    }

    const hours = digits.slice(0, 2);

    if (digits.length <= 2) {
      return hours;
    }

    return hours + ':' + digits.slice(2, 4);
  }

  function maskTime(rawValue) {
    const trimmed = String(rawValue == null ? '' : rawValue).trim();
    const typedColon = /^(\d{1,2}):(\d{0,2})$/.exec(trimmed);
    const digits = typedColon
      ? typedColon[1].padStart(2, '0') + typedColon[2]
      : trimmed.replace(/\D/g, '').slice(0, 4);
    let formatted = formatTimeDigits(digits);

    if (typedColon && typedColon[2].length === 0) {
      formatted = digits.slice(0, 2) + ':';
    }

    return formatted;
  }

  function timeBackspace(value, cursor) {
    const beforeCursor = value.slice(0, cursor);

    if (/[0-9]/.test(beforeCursor.charAt(beforeCursor.length - 1)) || cursor < 2) {
      return null;
    }

    const trimmed = value.slice(0, cursor - 2) + value.slice(cursor - 1);
    return maskTime(trimmed);
  }

  function createToast(options) {
    const elements = options || {};
    let timer = null;

    function hide() {
      if (timer !== null) {
        root.clearTimeout(timer);
        timer = null;
      }

      if (elements.toast) {
        elements.toast.hidden = true;
      }
    }

    function show(message, isError) {
      if (!elements.toast || !elements.text) {
        return;
      }

      const error = Boolean(isError);
      elements.text.textContent = message;

      if (elements.successIcon || elements.errorIcon) {
        elements.toast.classList.toggle('toast--error', error);
        if (elements.successIcon) {
          elements.successIcon.hidden = error;
        }
        if (elements.errorIcon) {
          elements.errorIcon.hidden = !error;
        }
      }

      elements.toast.hidden = false;
      if (timer !== null) {
        root.clearTimeout(timer);
      }
      timer = root.setTimeout(hide, TOAST_DURATION);
    }

    return { show: show, hide: hide };
  }

  root.ZhkhShared = {
    toDateInputValue: toDateInputValue,
    parseDateValue: parseDateValue,
    parseTimeValue: parseTimeValue,
    combineDateTime: combineDateTime,
    parseServiceId: parseServiceId,
    formatPhoneDigits: formatPhoneDigits,
    maskPhone: maskPhone,
    phoneBackspace: phoneBackspace,
    formatTimeDigits: formatTimeDigits,
    maskTime: maskTime,
    timeBackspace: timeBackspace,
    createToast: createToast
  };
})(typeof window !== 'undefined' ? window : globalThis);
