const apiBase = 'https://web-basics-api-gagashaggy.msk1.amvera.tech/exam/api';
const storageKey = 'lingua-api-key';

export const element = (id) => document.getElementById(id);
export const money = (amount) => new Intl.NumberFormat('ru', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 0
}).format(amount);

export function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

export function button(text, action, className = 'btn btn-sm btn-outline-primary') {
  const item = node('button', text, className);
  item.type = 'button';
  item.addEventListener('click', action);
  return item;
}

export function notify(text, kind = 'success', region = element('notices')) {
  const alert = node('div', text, 'alert alert-' + kind);
  alert.setAttribute('role', kind === 'danger' ? 'alert' : 'status');
  region.replaceChildren(alert);
  setTimeout(() => alert.remove(), 5000);
}

export function setupAccess(load) {
  element('access').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = element('api-key');
    if (!input.value.trim()) return;
    sessionStorage.setItem(storageKey, input.value.trim());
    event.target.reset();
    location.reload();
  });
  load();
}

export async function api(path, method = 'GET', data) {
  const key = sessionStorage.getItem(storageKey);
  if (!key) throw new Error('Введите ключ из СДО в разделе «Доступ к учебному API».');
  const url = new URL(apiBase + path);
  url.searchParams.set('api_key', key);
  const options = { method, redirect: 'error' };
  if (data) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  let response;
  let result;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  options.signal = controller.signal;
  try {
    response = await fetch(url, options);
    result = await response.json().catch((error) => {
      if (controller.signal.aborted) throw error;
      return null;
    });
  } catch {
    if (controller.signal.aborted) {
      throw new Error('Учебный API не ответил за 15 секунд. Попробуйте ещё раз.');
    }
    throw new Error('Не удалось подключиться к учебному API. Попробуйте ещё раз.');
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok || result?.error) {
    throw new Error(result?.error || 'Ошибка учебного API (' + response.status + ').');
  }
  if (result === null) throw new Error('Учебный API вернул неверный ответ.');
  return result;
}

export function pagination(id, list, page, change) {
  const perPage = 5;
  const count = Math.ceil(list.length / perPage);
  const root = element(id);
  root.replaceChildren();
  page = Math.min(Math.max(1, page), Math.max(1, count));
  function link(text, target, disabled = false) {
    const item = node('li', undefined, 'page-item');
    const control = button(text, () => change(target), 'page-link');
    control.disabled = disabled;
    if (text === String(page)) {
      item.classList.add('active');
      control.setAttribute('aria-current', 'page');
    }
    item.append(control);
    root.append(item);
  }
  if (count > 1) {
    link('Назад', page - 1, page === 1);
    for (let number = 1; number <= count; number += 1) link(String(number), number);
    link('Далее', page + 1, page === count);
  }
  return list.slice((page - 1) * perPage, page * perPage);
}

export function row(values) {
  const item = node('tr');
  for (const value of values) {
    const cell = node('td');
    cell.append(value);
    item.append(cell);
  }
  return item;
}

export function levelName(value) {
  return { Beginner: 'Начальный', Intermediate: 'Средний', Advanced: 'Продвинутый' }[value] || value;
}

export function createModal(title, body) {
  const modal = node('div', undefined, 'modal fade');
  modal.tabIndex = -1;
  const dialog = node('div', undefined, 'modal-dialog modal-dialog-scrollable');
  const content = node('div', undefined, 'modal-content');
  const header = node('div', undefined, 'modal-header');
  const heading = node('h2', title, 'modal-title fs-5');
  heading.id = 'dialog-title';
  modal.setAttribute('aria-labelledby', heading.id);
  const close = node('button', undefined, 'btn-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть');
  close.dataset.bsDismiss = 'modal';
  header.append(heading, close);
  content.append(header, body);
  dialog.append(content);
  modal.append(dialog);
  document.body.append(modal);
  const instance = new window.bootstrap.Modal(modal);
  modal.addEventListener('hidden.bs.modal', () => {
    instance.dispose();
    modal.remove();
  }, { once: true });
  instance.show();
  return instance;
}
