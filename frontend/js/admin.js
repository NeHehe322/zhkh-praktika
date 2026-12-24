(function () {
  'use strict';

  const shared = window.ZhkhShared;
  const PAGE_SIZE = 50;
  const MAX_LOADED = 500;
  const ADMIN_KEY_STORAGE = 'zhkh-admin-key';
  const SKELETON_ROWS = 3;
  const STATUS_CLASSES = {
    'Новая': 'status-badge--new',
    'В работе': 'status-badge--progress',
    'Выполнена': 'status-badge--done',
    'Отменена': 'status-badge--canceled'
  };

  const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  function readAdminKey() {
    try {
      return window.sessionStorage.getItem(ADMIN_KEY_STORAGE) || '';
    } catch (error) {
      return '';
    }
  }

  function storeAdminKey(key) {
    try {
      if (key) {
        window.sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
      } else {
        window.sessionStorage.removeItem(ADMIN_KEY_STORAGE);
      }
    } catch (error) {
      return;
    }
  }

  const state = {
    orders: [],
    statuses: [],
    loading: false,
    busy: false,
    hasMore: false,
    adminKey: readAdminKey()
  };

  const elements = {
    tableWrap: document.getElementById('admin-table-wrap'),
    tableBody: document.getElementById('admin-table-body'),
    error: document.getElementById('admin-error'),
    retry: document.getElementById('admin-retry'),
    empty: document.getElementById('admin-empty'),
    login: document.getElementById('admin-login'),
    loginKey: document.getElementById('admin-key'),
    loginError: document.getElementById('admin-login-error'),
    loadMore: document.getElementById('admin-load-more'),
    toast: document.getElementById('admin-toast'),
    toastText: document.getElementById('admin-toast-text'),
    toastClose: document.getElementById('admin-toast-close'),
    toastIconSuccess: document.getElementById('admin-toast-icon-success'),
    toastIconError: document.getElementById('admin-toast-icon-error')
  };

  const toast = shared.createToast({
    toast: elements.toast,
    text: elements.toastText,
    successIcon: elements.toastIconSuccess,
    errorIcon: elements.toastIconError
  });

  function formatDateTime(value) {
    if (!value) {
      return '—';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return dateFormatter.format(date);
  }

  function getStatusClass(statusName) {
    return STATUS_CLASSES[statusName] || 'status-badge--neutral';
  }

  function getStatusNameById(statusId) {
    const status = state.statuses.find(function (item) {
      return item.statusId === statusId;
    });
    return status ? status.statusName : 'выбранный статус';
  }

  function getErrorMessage(error, fallback) {
    if (error && typeof error.message === 'string' && error.message) {
      return error.message;
    }
    return fallback;
  }

  function createSkeletonRow() {
    const row = document.createElement('tr');
    row.className = 'skeleton-row';
    row.setAttribute('aria-hidden', 'true');

    const cell = document.createElement('td');
    cell.colSpan = 8;

    const bar = document.createElement('div');
    bar.className = 'skeleton-bar';
    cell.appendChild(bar);
    row.appendChild(cell);

    return row;
  }

  function renderSkeletons() {
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < SKELETON_ROWS; index += 1) {
      fragment.appendChild(createSkeletonRow());
    }

    elements.tableBody.replaceChildren(fragment);
  }

  function createCell(className) {
    const cell = document.createElement('td');
    if (className) {
      cell.className = className;
    }
    return cell;
  }

  function createCommentCell(comment) {
    const cell = createCell();
    const text = typeof comment === 'string' ? comment.trim() : '';

    if (!text) {
      const empty = document.createElement('span');
      empty.className = 'admin-table__muted';
      empty.textContent = '—';
      cell.appendChild(empty);
      return cell;
    }

    const span = document.createElement('span');
    span.className = 'admin-table__comment';
    span.textContent = text;
    span.title = text;
    cell.appendChild(span);
    return cell;
  }

  function createStatusCell(order) {
    const cell = createCell();

    const wrapper = document.createElement('div');
    wrapper.className = 'status-cell';

    const badge = document.createElement('span');
    badge.className = 'status-badge ' + getStatusClass(order.statusName);
    badge.textContent = order.statusName || 'Без статуса';

    const select = document.createElement('select');
    select.className = 'status-select';
    select.setAttribute('aria-label', 'Изменить статус заявки №' + order.orderId);

    const currentStatus = state.statuses.find(function (status) {
      return status.statusName === order.statusName;
    });

    state.statuses.forEach(function (status) {
      const option = document.createElement('option');
      option.value = String(status.statusId);
      option.textContent = status.statusName;
      if (currentStatus && status.statusId === currentStatus.statusId) {
        option.selected = true;
      }
      select.appendChild(option);
    });

    if (!currentStatus) {
      select.selectedIndex = -1;
    }

    select.dataset.previousStatusId = currentStatus ? String(currentStatus.statusId) : '';
    select.addEventListener('change', function () {
      handleStatusChange(order, select);
    });

    wrapper.append(badge, select);
    cell.appendChild(wrapper);
    return cell;
  }

  function createActionsCell(order) {
    const cell = createCell('admin-table__actions');

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'delete-button';
    button.textContent = 'Удалить';
    button.setAttribute('aria-label', 'Удалить заявку №' + order.orderId);
    button.addEventListener('click', function () {
      handleDelete(order);
    });

    cell.appendChild(button);
    return cell;
  }

  function createOrderRow(order) {
    const row = document.createElement('tr');
    row.dataset.orderId = String(order.orderId);

    const idCell = createCell('admin-table__id');
    idCell.textContent = String(order.orderId);

    const serviceCell = createCell('admin-table__service');
    serviceCell.textContent = order.serviceTitle || '—';

    const dateCell = createCell('admin-table__date');
    dateCell.textContent = formatDateTime(order.orderDate);

    const clientCell = createCell('admin-table__client');
    clientCell.textContent = order.clientName || '—';

    const phoneCell = createCell('admin-table__phone');
    phoneCell.textContent = order.clientPhone || '—';

    row.append(
      idCell,
      serviceCell,
      dateCell,
      clientCell,
      phoneCell,
      createCommentCell(order.comment),
      createStatusCell(order),
      createActionsCell(order)
    );

    return row;
  }

  function updateControlsDisabled() {
    elements.tableBody.querySelectorAll('.status-select, .delete-button').forEach(function (control) {
      control.disabled = state.busy;
    });
  }

  function renderOrders(orders) {
    elements.error.hidden = true;

    if (orders.length === 0) {
      elements.tableBody.replaceChildren();
      elements.tableWrap.hidden = true;
      elements.empty.hidden = false;
      elements.loadMore.hidden = true;
      return;
    }

    elements.empty.hidden = true;
    elements.tableWrap.hidden = false;

    const fragment = document.createDocumentFragment();
    orders.forEach(function (order) {
      fragment.appendChild(createOrderRow(order));
    });
    elements.tableBody.replaceChildren(fragment);
    elements.loadMore.hidden = !state.hasMore;
  }

  function showLoadingState() {
    elements.error.hidden = true;
    elements.empty.hidden = true;
    elements.tableWrap.hidden = false;
    elements.tableWrap.setAttribute('aria-busy', 'true');
    elements.loadMore.hidden = true;
    renderSkeletons();
  }

  function showErrorState() {
    elements.error.hidden = false;
    elements.empty.hidden = true;
    elements.tableWrap.hidden = true;
    elements.loadMore.hidden = true;
    elements.tableBody.replaceChildren();
  }

  function showLogin(message) {
    elements.login.hidden = false;
    elements.loginError.textContent = message || '';
    elements.loginError.hidden = !message;
    elements.error.hidden = true;
    elements.empty.hidden = true;
    elements.tableWrap.hidden = true;
    elements.loadMore.hidden = true;
    elements.tableBody.replaceChildren();
    elements.loginKey.value = '';
    elements.loginKey.focus();
  }

  function hideLogin() {
    elements.login.hidden = true;
    elements.loginError.textContent = '';
    elements.loginError.hidden = true;
  }

  function handleUnauthorized() {
    state.adminKey = '';
    storeAdminKey('');
    state.orders = [];
    state.hasMore = false;
    showLogin('Неверный ключ администратора.');
  }

  async function loadOrders() {
    if (state.loading) {
      return false;
    }

    if (!state.adminKey) {
      showLogin('');
      return false;
    }

    const requested = Math.min(Math.max(state.orders.length, PAGE_SIZE), MAX_LOADED);

    state.loading = true;
    state.busy = true;
    showLoadingState();

    try {
      if (!window.ZhkhApi) {
        throw new Error('API client is not loaded');
      }

      const results = await Promise.all([
        window.ZhkhApi.getOrders(state.adminKey, requested, 0),
        window.ZhkhApi.getStatuses()
      ]);

      state.orders = Array.isArray(results[0]) ? results[0] : [];
      state.statuses = Array.isArray(results[1]) ? results[1] : [];
      state.hasMore = state.orders.length === requested && state.orders.length < MAX_LOADED;
      renderOrders(state.orders);
      return true;
    } catch (error) {
      console.error('Ошибка загрузки заявок:', error);
      if (error && error.status === 401) {
        handleUnauthorized();
      } else {
        showErrorState();
      }
      return false;
    } finally {
      state.loading = false;
      state.busy = false;
      updateControlsDisabled();
      elements.tableWrap.setAttribute('aria-busy', 'false');
    }
  }

  async function loadMore() {
    if (state.loading || state.busy || !state.hasMore || state.orders.length >= MAX_LOADED) {
      return;
    }

    state.loading = true;
    state.busy = true;
    elements.loadMore.disabled = true;
    updateControlsDisabled();

    try {
      const next = await window.ZhkhApi.getOrders(state.adminKey, PAGE_SIZE, state.orders.length);
      const items = Array.isArray(next) ? next : [];
      state.orders = state.orders.concat(items);
      state.hasMore = items.length === PAGE_SIZE && state.orders.length < MAX_LOADED;
      renderOrders(state.orders);
    } catch (error) {
      console.error('Ошибка загрузки заявок:', error);
      if (error && error.status === 401) {
        handleUnauthorized();
      } else {
        toast.show(getErrorMessage(error, 'Не удалось загрузить заявки.'), true);
      }
    } finally {
      state.loading = false;
      state.busy = false;
      elements.loadMore.disabled = false;
      updateControlsDisabled();
    }
  }

  async function handleStatusChange(order, select) {
    if (state.busy) {
      return;
    }

    const previousId = select.dataset.previousStatusId || '';
    const newId = select.value;

    if (!newId || newId === previousId) {
      return;
    }

    state.busy = true;
    updateControlsDisabled();

    try {
      const updated = await window.ZhkhApi.updateOrderStatus(order.orderId, Number(newId), state.adminKey);
      const statusName = updated && updated.statusName
        ? updated.statusName
        : getStatusNameById(Number(newId));
      const refreshed = await loadOrders();
      state.busy = false;
      updateControlsDisabled();

      if (refreshed) {
        toast.show('Статус заявки №' + order.orderId + ' изменён на «' + statusName + '».');
      } else {
        toast.show('Статус изменён, но не удалось обновить список.', true);
      }
    } catch (error) {
      console.error('Ошибка изменения статуса:', error);
      state.busy = false;
      updateControlsDisabled();

      if (error && error.status === 401) {
        handleUnauthorized();
        return;
      }

      select.value = previousId;
      toast.show(getErrorMessage(error, 'Не удалось изменить статус заявки.'), true);
    }
  }

  async function handleDelete(order) {
    if (state.busy) {
      return;
    }

    const confirmed = window.confirm('Удалить заявку №' + order.orderId + '? Это действие нельзя отменить.');
    if (!confirmed) {
      return;
    }

    state.busy = true;
    updateControlsDisabled();

    try {
      await window.ZhkhApi.deleteOrder(order.orderId, state.adminKey);
      const refreshed = await loadOrders();
      state.busy = false;
      updateControlsDisabled();

      if (refreshed) {
        toast.show('Заявка №' + order.orderId + ' удалена.');
      } else {
        toast.show('Заявка удалена, но не удалось обновить список.', true);
      }
    } catch (error) {
      console.error('Ошибка удаления заявки:', error);
      state.busy = false;
      updateControlsDisabled();

      if (error && error.status === 401) {
        handleUnauthorized();
        return;
      }

      if (error && error.status === 404) {
        const refreshed = await loadOrders();
        state.busy = false;
        updateControlsDisabled();
        toast.show('Заявка №' + order.orderId + ' уже не найдена.' + (refreshed ? ' Список обновлён.' : ''), true);
      } else {
        toast.show(getErrorMessage(error, 'Не удалось удалить заявку.'), true);
      }
    }
  }

  function handleLogin(event) {
    event.preventDefault();
    const key = elements.loginKey.value.trim();

    if (!key) {
      elements.loginError.textContent = 'Введите ключ администратора.';
      elements.loginError.hidden = false;
      return;
    }

    state.adminKey = key;
    storeAdminKey(key);
    hideLogin();
    loadOrders();
  }

  elements.login.addEventListener('submit', handleLogin);
  elements.loadMore.addEventListener('click', loadMore);
  elements.retry.addEventListener('click', loadOrders);
  elements.toastClose.addEventListener('click', toast.hide);

  if (state.adminKey) {
    loadOrders();
  } else {
    showLogin('');
  }
})();
