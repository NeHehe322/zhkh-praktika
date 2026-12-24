(function () {
  'use strict';

  const REQUEST_TIMEOUT = 15000;
  const API_BASE_URL = resolveBaseUrl();

  function resolveBaseUrl() {
    const meta = document.querySelector('meta[name="zhkh-api-base"]');
    const content = meta && meta.content ? meta.content.trim() : '';
    return (content || 'http://localhost:5000/api').replace(/\/+$/, '');
  }

  class ApiError extends Error {
    constructor(message, status, payload) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.payload = payload;
    }
  }

  function extractMessage(payload, status) {
    if (payload && payload.errors && typeof payload.errors === 'object') {
      const firstKey = Object.keys(payload.errors)[0];
      const messages = firstKey ? payload.errors[firstKey] : null;

      if (Array.isArray(messages) && messages.length > 0) {
        return String(messages[0]);
      }
    }

    if (payload && typeof payload.detail === 'string' && payload.detail) {
      return payload.detail;
    }

    if (payload && typeof payload.title === 'string' && payload.title) {
      return payload.title;
    }

    return 'Ошибка запроса (' + status + ').';
  }

  async function readPayload(response) {
    const contentType = response.headers.get('content-type') || '';

    if (contentType.indexOf('application/json') !== -1) {
      try {
        return await response.json();
      } catch (error) {
        return null;
      }
    }

    const text = await response.text();
    return text || null;
  }

  async function request(path, options) {
    const config = options || {};
    const headers = Object.assign({ Accept: 'application/json' }, config.headers || {});
    const controller = new AbortController();
    const timer = window.setTimeout(function () {
      controller.abort();
    }, REQUEST_TIMEOUT);
    let response;

    try {
      response = await fetch(API_BASE_URL + path, Object.assign({}, config, {
        headers: headers,
        signal: controller.signal
      }));
    } catch (error) {
      throw new ApiError('Не удалось подключиться к серверу.', 0, null);
    } finally {
      window.clearTimeout(timer);
    }

    const payload = response.status === 204 ? null : await readPayload(response);

    if (!response.ok) {
      throw new ApiError(extractMessage(payload, response.status), response.status, payload);
    }

    return payload;
  }

  function adminHeaders(adminKey) {
    return { 'X-Admin-Key': adminKey || '' };
  }

  window.ZhkhApi = {
    ApiError: ApiError,
    getCategories: function () {
      return request('/categories');
    },
    getServices: function () {
      return request('/services');
    },
    getStatuses: function () {
      return request('/statuses');
    },
    getOrders: function (adminKey, take, skip) {
      const query = '?take=' + encodeURIComponent(take) + '&skip=' + encodeURIComponent(skip);
      return request('/orders' + query, { headers: adminHeaders(adminKey) });
    },
    createOrder: function (order) {
      return request('/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(order)
      });
    },
    updateOrderStatus: function (orderId, statusId, adminKey) {
      return request('/orders/' + encodeURIComponent(orderId) + '/status', {
        method: 'PATCH',
        headers: Object.assign({ 'Content-Type': 'application/json' }, adminHeaders(adminKey)),
        body: JSON.stringify({ statusId: statusId })
      });
    },
    deleteOrder: function (orderId, adminKey) {
      return request('/orders/' + encodeURIComponent(orderId), {
        method: 'DELETE',
        headers: adminHeaders(adminKey)
      });
    }
  };
})();
