import { api, button, createModal, element, money, node, notify, pagination, row, setupAccess } from './common.js';
import { openEditor, optionLabels } from './editor.js';

let orders = [];
let courses = [];
let tutors = [];
let page = 1;

function subject(order) {
  const hasCourse = Boolean(order.course_id);
  const id = hasCourse ? order.course_id : order.tutor_id;
  return (hasCourse ? courses : tutors).find((item) => item.id === id);
}

function title(order) {
  return subject(order)?.name || (order.course_id ? 'Курс №' + order.course_id : 'Репетитор №' + order.tutor_id);
}

function startsAt(order) {
  return order.date_start.split('-').reverse().join('.') + ' в ' + order.time_start.slice(0, 5);
}

async function action(order, edit, control) {
  control.disabled = true;
  try {
    const item = await api('/orders/' + order.id);
    const info = subject(item) || await api(item.course_id ? '/course/' + item.course_id : '/tutors/' + item.tutor_id);
    if (edit) {
      openEditor({
        [item.course_id ? 'course' : 'tutor']: info,
        order: item,
        saved: (updated) => {
          orders = orders.map((entry) => entry.id === item.id ? { ...entry, ...updated } : entry);
          renderOrders();
        }
      });
      return;
    }
    const body = node('div', undefined, 'modal-body');
    body.append(
      node('h3', info.name, 'h6'),
      node('p', info.description || 'Индивидуальные занятия с репетитором'),
      node('p', 'Начало — ' + startsAt(item)),
      node('p', 'Студентов — ' + item.persons),
      node('p', 'Продолжительность — ' + item.duration + ' ч'),
      node('p', 'Стоимость — ' + money(item.price))
    );
    const active = Object.keys(optionLabels).filter((key) => item[key]);
    if (active.length) {
      const list = node('ul');
      list.append(...active.map((key) => node('li', optionLabels[key])));
      body.append(list);
    }
    createModal('Подробнее о заявке', body);
  } catch (error) {
    notify(error.message, 'danger');
  } finally {
    control.disabled = false;
  }
}

function confirmDelete(order) {
  const body = node('div', undefined, 'modal-body');
  const region = node('div');
  region.setAttribute('aria-live', 'polite');
  const no = button('Нет', () => modal.hide(), 'btn btn-outline-secondary me-2');
  const yes = button('Да', async () => {
    yes.disabled = true;
    try {
      await api('/orders/' + order.id, 'DELETE');
      orders = orders.filter((entry) => entry.id !== order.id);
      page = Math.min(page, Math.max(1, Math.ceil(orders.length / 5)));
      renderOrders();
      modal.hide();
      notify('Заявка удалена.');
    } catch (error) {
      notify(error.message, 'danger', region);
    } finally {
      yes.disabled = false;
    }
  }, 'btn btn-danger');
  body.append(region, node('p', 'Вы уверены, что хотите удалить заявку?'), no, yes);
  const modal = createModal('Удаление заявки', body);
}

function renderOrders() {
  const visible = pagination('order-pages', orders, page, (number) => {
    page = number;
    renderOrders();
  });
  element('order-status').textContent = orders.length ? '' : 'Заявок пока нет.';
  const lines = visible.map((order, index) => {
    const actions = node('div', undefined, 'd-flex flex-wrap gap-2');
    actions.append(
      button('Подробнее', (event) => action(order, false, event.currentTarget)),
      button('Изменить', (event) => action(order, true, event.currentTarget)),
      button('Удалить', () => confirmDelete(order), 'btn btn-sm btn-outline-danger')
    );
    return row([String((page - 1) * 5 + index + 1), title(order), startsAt(order), money(order.price), actions]);
  });
  element('order-list').replaceChildren(...lines);
}

async function loadOrders() {
  const status = element('order-status');
  status.textContent = 'Загрузка заявок…';
  try {
    [orders, courses, tutors] = await Promise.all([
      api('/orders'), api('/courses').catch(() => []), api('/tutors').catch(() => [])
    ]);
    renderOrders();
  } catch (error) {
    status.textContent = error.message;
  }
}

setupAccess(loadOrders);
