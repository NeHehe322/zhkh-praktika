(function () {
  'use strict';

  const DEFAULT_ICON = 'img/services/default.png';

  const state = {
    categories: [],
    categoryById: new Map(),
    services: [],
    categoryId: null,
    query: ''
  };

  const elements = {
    grid: document.getElementById('services-grid'),
    error: document.getElementById('catalog-error'),
    retry: document.getElementById('retry-button'),
    count: document.getElementById('catalog-count'),
    search: document.getElementById('service-search'),
    filters: document.getElementById('category-filters')
  };

  function normalize(value) {
    return String(value == null ? '' : value)
      .toLocaleLowerCase('ru-RU')
      .replace(/ё/g, 'е');
  }

  function pluralizeServices(count) {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod10 === 1 && mod100 !== 11) {
      return 'услуга';
    }

    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return 'услуги';
    }

    return 'услуг';
  }

  function formatPrice(price) {
    const value = Number(price);

    if (value === 0) {
      return 'Бесплатно';
    }

    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  function resolveImageUrl(imageUrl) {
    const match = typeof imageUrl === 'string'
      ? imageUrl.match(/^\/?img\/services\/([A-Za-z0-9._-]+)$/)
      : null;

    return match ? 'img/services/' + match[1] : DEFAULT_ICON;
  }

  function getCategoryName(service) {
    return state.categoryById.get(service.categoryId) || 'Без категории';
  }

  function createCategoryButton(label, categoryId) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'filter-button';
    button.textContent = label;
    button.dataset.categoryId = categoryId == null ? '' : String(categoryId);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', function () {
      state.categoryId = categoryId;
      updateFilterButtons();
      applyFilters();
    });
    return button;
  }

  function renderCategories() {
    const fragment = document.createDocumentFragment();
    fragment.appendChild(createCategoryButton('Все услуги', null));
    state.categories.forEach(function (category) {
      fragment.appendChild(createCategoryButton(category.categoryName, category.categoryId));
    });
    elements.filters.replaceChildren(fragment);
    updateFilterButtons();
  }

  function updateFilterButtons() {
    elements.filters.querySelectorAll('.filter-button').forEach(function (button) {
      const buttonCategoryId = button.dataset.categoryId === '' ? null : Number(button.dataset.categoryId);
      button.setAttribute('aria-pressed', String(buttonCategoryId === state.categoryId));
    });
  }

  function createServiceCard(service) {
    const card = document.createElement('a');
    card.className = 'service-card';
    card.href = 'order.html?serviceId=' + encodeURIComponent(service.serviceId);
    card.setAttribute('aria-label', 'Оформить заявку: ' + service.title);

    const top = document.createElement('div');
    top.className = 'service-card__top';

    const category = document.createElement('span');
    category.className = 'service-card__category';
    category.textContent = getCategoryName(service);

    const iconWrap = document.createElement('span');
    iconWrap.className = 'service-card__icon-wrap';

    const icon = document.createElement('img');
    icon.className = 'service-card__icon';
    icon.src = resolveImageUrl(service.imageUrl);
    icon.alt = '';
    icon.width = 56;
    icon.height = 56;
    icon.loading = 'lazy';
    icon.decoding = 'async';

    let fallbackApplied = false;
    icon.addEventListener('error', function () {
      if (!fallbackApplied) {
        fallbackApplied = true;
        icon.src = DEFAULT_ICON;
      }
    });

    iconWrap.appendChild(icon);
    top.append(category, iconWrap);

    const title = document.createElement('h3');
    title.className = 'service-card__title';
    title.textContent = service.title;

    const description = document.createElement('p');
    description.className = 'service-card__description';
    description.textContent = service.description || 'Подробности уточняйте у службы поддержки.';

    const footer = document.createElement('div');
    footer.className = 'service-card__footer';

    const price = document.createElement('span');
    price.className = 'service-card__price';
    price.textContent = formatPrice(service.price);

    footer.appendChild(price);
    card.append(top, title, description, footer);

    return card;
  }

  function createEmptyState() {
    const block = document.createElement('div');
    block.className = 'empty-state';

    const text = document.createElement('p');
    text.className = 'empty-state__text';
    text.textContent = 'По вашему запросу услуги не найдены. Попробуйте изменить запрос или выбрать другую категорию.';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button--secondary';
    button.textContent = 'Сбросить фильтры';
    button.addEventListener('click', resetFilters);

    block.append(text, button);
    return block;
  }

  function renderSkeletons() {
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < 8; index += 1) {
      const skeleton = document.createElement('div');
      skeleton.className = 'service-card service-card--skeleton';
      skeleton.setAttribute('aria-hidden', 'true');
      fragment.appendChild(skeleton);
    }

    elements.grid.replaceChildren(fragment);
    elements.grid.setAttribute('aria-busy', 'true');
  }

  function renderServices(services) {
    elements.grid.setAttribute('aria-busy', 'false');

    if (services.length === 0) {
      elements.grid.replaceChildren(createEmptyState());
      return;
    }

    const fragment = document.createDocumentFragment();
    services.forEach(function (service) {
      fragment.appendChild(createServiceCard(service));
    });
    elements.grid.replaceChildren(fragment);
  }

  function applyFilters() {
    const query = normalize(state.query).trim();

    const filtered = state.services.filter(function (service) {
      if (state.categoryId !== null && service.categoryId !== state.categoryId) {
        return false;
      }

      if (!query) {
        return true;
      }

      const searchText = normalize([
        service.title,
        service.description,
        getCategoryName(service)
      ].join(' '));

      return searchText.includes(query);
    });

    renderServices(filtered);
    elements.count.textContent = 'Найдено ' + filtered.length + ' ' + pluralizeServices(filtered.length);
  }

  function resetFilters() {
    state.query = '';
    state.categoryId = null;
    elements.search.value = '';
    updateFilterButtons();
    applyFilters();
  }

  function showError() {
    elements.error.hidden = false;
    elements.grid.hidden = true;
    elements.grid.setAttribute('aria-busy', 'false');
    elements.search.disabled = true;
    elements.count.textContent = 'Каталог недоступен';
  }

  async function loadCatalog() {
    elements.error.hidden = true;
    elements.grid.hidden = false;
    elements.search.disabled = true;
    elements.count.textContent = 'Загрузка услуг…';
    elements.filters.replaceChildren();
    renderSkeletons();

    try {
      if (!window.ZhkhApi) {
        throw new Error('API client is not loaded');
      }

      const results = await Promise.all([
        window.ZhkhApi.getCategories(),
        window.ZhkhApi.getServices()
      ]);

      state.categories = Array.isArray(results[0]) ? results[0] : [];
      state.services = Array.isArray(results[1]) ? results[1] : [];
      state.categoryById = new Map(state.categories.map(function (category) {
        return [category.categoryId, category.categoryName];
      }));
      state.categoryId = null;
      state.query = '';
      elements.search.value = '';

      renderCategories();
      elements.search.disabled = false;
      applyFilters();
    } catch (error) {
      console.error('Ошибка загрузки каталога:', error);
      showError();
    }
  }

  elements.search.addEventListener('input', function (event) {
    state.query = event.target.value;
    applyFilters();
  });

  elements.retry.addEventListener('click', loadCatalog);

  loadCatalog();
})();
