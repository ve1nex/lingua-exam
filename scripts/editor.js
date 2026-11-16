import { api, button, createModal, money, node, notify } from './common.js';

const automatic = {
  early_registration: 'Ранняя регистрация −10%',
  group_enrollment: 'Групповая запись −15%',
  intensive_course: 'Интенсивный курс +20%'
};
const extras = {
  supplementary: 'Учебные материалы +2 000 ₽ на человека',
  personalized: 'Индивидуальные занятия +1 500 ₽ в неделю',
  excursions: 'Культурные экскурсии +25%',
  assessment: 'Оценка уровня +300 ₽',
  interactive: 'Онлайн-платформа +50%'
};

export const optionLabels = { ...automatic, ...extras };

const holidays = ['02-23', '03-08', '05-01', '05-09', '06-12', '11-04'];

function addMonths(date) {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

export function calculate(course, tutor, values, today = new Date()) {
  const date = new Date(values.date_start + 'T00:00:00');
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const active = {
    ...values.options,
    early_registration: Boolean(course && date >= addMonths(today)),
    group_enrollment: Boolean(course && values.persons >= 5),
    intensive_course: Boolean(course && course.week_length >= 5)
  };
  const duration = course ? course.total_length * course.week_length : values.duration;
  if (tutor) return { duration, price: tutor.price_per_hour * duration * values.persons, active };
  const weekday = date.getDay();
  const suffix = values.date_start.slice(5);
  const holiday = holidays.includes(suffix) || (suffix.startsWith('01-') && date.getDate() <= 8);
  const hour = Number(values.time_start.slice(0, 2));
  const morning = hour >= 9 && hour < 12 ? 400 : 0;
  const evening = hour >= 18 && hour < 20 ? 1000 : 0;
  const base = (course.course_fee_per_hour * duration * (holiday || weekday === 0 || weekday === 6 ? 1.5 : 1)
    + morning + evening) * values.persons;
  let price = base;
  if (active.early_registration) price *= .9;
  if (active.group_enrollment) price *= .85;
  if (active.intensive_course) price *= 1.2;
  if (active.supplementary) price += 2000 * values.persons;
  if (active.personalized) price += 1500 * course.total_length;
  if (active.excursions) price *= 1.25;
  if (active.assessment) price += 300;
  if (active.interactive) price *= 1.5;
  return { duration, price: Math.round(price), active };
}

function field(form, label, tag, name, attributes = {}) {
  const wrapper = node('label', label, 'form-label d-block mb-3');
  const input = node(tag, undefined, tag === 'select' ? 'form-select mt-1' : 'form-control mt-1');
  input.name = name;
  Object.assign(input, attributes);
  wrapper.append(input);
  form.append(wrapper);
  return input;
}

function option(select, value, label) {
  const item = node('option', label);
  item.value = value;
  select.append(item);
}

function formatDate(date) {
  return date.split('-').reverse().join('.');
}

export function openEditor({ course, tutor, order, saved }) {
  const form = node('form', undefined, 'modal-body');
  const region = node('div');
  region.setAttribute('aria-live', 'polite');
  form.append(region);
  if (course) field(form, 'Курс', 'input', 'course', { value: course.name, readOnly: true });
  field(form, course ? 'Преподаватель' : 'Репетитор', 'input', 'teacher', {
    value: course ? course.teacher : tutor.name, readOnly: true
  });
  const existingDate = order?.date_start || '';
  const existingTime = order?.time_start?.slice(0, 5) || '';
  const date = field(form, 'Дата начала', course ? 'select' : 'input', 'date_start', { required: true });
  const time = field(form, 'Время начала', course ? 'select' : 'input', 'time_start', { required: true });
  const schedule = new Map();
  if (course) {
    for (const slot of course.start_dates) {
      const day = slot.slice(0, 10);
      const start = slot.slice(11, 16);
      if (!schedule.has(day)) schedule.set(day, new Set());
      schedule.get(day).add(start);
    }
    if (existingDate && existingTime) {
      if (!schedule.has(existingDate)) schedule.set(existingDate, new Set());
      schedule.get(existingDate).add(existingTime);
    }
    option(date, '', 'Выберите дату');
    [...schedule.keys()].sort().forEach((day) => option(date, day, formatDate(day)));
  } else {
    date.type = 'date';
    time.type = 'time';
    time.value = existingTime;
  }
  date.value = existingDate;

  const duration = field(form, course ? 'Продолжительность' : 'Продолжительность, ч', 'input', 'duration',
    course ? { readOnly: true } : { type: 'number', min: '1', max: '40', step: '1', value: order?.duration || 1, required: true });
  const persons = field(form, 'Количество студентов', 'input', 'persons', {
    type: 'number', min: '1', max: '20', step: '1', value: order?.persons || 1, required: true
  });
  const checks = {};
  const applied = node('p', undefined, 'small mb-2');
  if (course) {
    const group = node('fieldset', undefined, 'mb-3');
    group.append(node('legend', 'Дополнительные параметры', 'fs-6'));
    group.append(applied);
    for (const [key, label] of Object.entries(extras)) {
      const wrapper = node('label', undefined, 'form-check d-flex gap-2');
      const check = node('input', undefined, 'form-check-input');
      check.type = 'checkbox';
      check.checked = Boolean(order?.[key]);
      checks[key] = check;
      wrapper.append(check, label);
      group.append(wrapper);
    }
    form.append(group);
  }
  const total = node('p', undefined, 'fw-bold');
  total.setAttribute('aria-live', 'polite');
  form.append(total);
  const cancel = button('Отмена', () => modal.hide(), 'btn btn-outline-secondary me-2');
  const submit = node('button', order ? 'Сохранить' : 'Отправить', 'btn btn-primary');
  submit.type = 'submit';
  form.append(cancel, submit);
  const modal = createModal(order ? 'Редактирование заявки' : 'Оформление заявки', form);

  function showTimes(selected = '') {
    if (!course) return;
    time.replaceChildren();
    option(time, '', 'Выберите время');
    time.disabled = !date.value;
    for (const start of [...(schedule.get(date.value) || [])].sort()) {
      const [hours, minutes] = start.split(':').map(Number);
      const endMinutes = (hours * 60 + minutes + course.week_length * 60) % 1440;
      const end = [Math.floor(endMinutes / 60), endMinutes % 60].map((number) => String(number).padStart(2, '0')).join(':');
      option(time, start, start + '–' + end);
    }
    time.value = selected;
  }

  function values() {
    return {
      date_start: date.value,
      time_start: time.value,
      duration: Number(duration.value),
      persons: Number(persons.value),
      options: Object.fromEntries(Object.keys(extras).map((key) => [key, Boolean(checks[key]?.checked)]))
    };
  }

  function updatePrice() {
    const chosen = values();
    const result = calculate(course, tutor, chosen);
    if (course) {
      duration.value = course.total_length + ' нед.';
      if (date.value) {
        const end = new Date(date.value + 'T00:00:00');
        end.setDate(end.getDate() + (course.total_length - 1) * 7);
        duration.value += ' · до ' + end.toLocaleDateString('ru');
      }
      applied.textContent = Object.keys(automatic).filter((key) => result.active[key])
        .map((key) => automatic[key]).join(' · ');
    }
    total.textContent = 'Итого — ' + (date.value && time.value && persons.validity.valid && duration.validity.valid
      ? money(result.price) : '—');
    return result;
  }

  date.addEventListener('change', () => {
    showTimes();
    updatePrice();
  });
  form.addEventListener('input', updatePrice);
  showTimes(existingTime);
  updatePrice();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    const chosen = values();
    if (!chosen.time_start) return;
    const result = updatePrice();
    const data = {
      [course ? 'course_id' : 'tutor_id']: (course || tutor).id,
      date_start: chosen.date_start,
      time_start: chosen.time_start,
      duration: result.duration,
      persons: chosen.persons,
      price: result.price,
      ...result.active
    };
    submit.disabled = true;
    try {
      const item = await api(order ? '/orders/' + order.id : '/orders', order ? 'PUT' : 'POST', data);
      form.reset();
      modal.hide();
      notify(order ? 'Заявка обновлена.' : 'Заявка отправлена.');
      saved?.(item);
    } catch (error) {
      notify(error.message, 'danger', region);
    } finally {
      submit.disabled = false;
    }
  });
}
