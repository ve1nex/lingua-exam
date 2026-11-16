import { api, button, createModal, element, levelName, node, pagination, row, setupAccess } from './common.js';
import { openEditor } from './editor.js';

let courses = [];
let tutors = [];
let selectedTutor;
let page = 1;

function renderCourses() {
  const query = element('course-name').value.trim().toLocaleLowerCase('ru');
  const level = element('course-level').value;
  const filtered = courses.filter((course) =>
    course.name.toLocaleLowerCase('ru').includes(query) && (!level || course.level === level)
  );
  element('course-status').textContent = filtered.length ? '' : 'Курсы не найдены.';
  const visible = pagination('course-pages', filtered, page, (number) => {
    page = number;
    renderCourses();
  });
  element('course-list').replaceChildren(...visible.map((course) => {
    const actions = node('div', undefined, 'd-flex gap-2 flex-wrap');
    actions.append(
      button('Подробнее', () => {
        const body = node('div', undefined, 'modal-body');
        body.append(node('p', course.description),
          node('p', 'Продолжительность — ' + course.total_length + ' нед., ' + course.week_length + ' ч/нед.'));
        createModal(course.name, body);
      }),
      button('Подать заявку', () => openEditor({ course }), 'btn btn-sm btn-primary')
    );
    const line = row([course.name, course.teacher, levelName(course.level), actions]);
    const tutorLink = button('Репетиторы', () => {
      const language = [...element('tutor-language').options].find((option) => option.value &&
        course.name.toLocaleLowerCase('ru').includes(option.value.toLocaleLowerCase('ru'))
      );
      element('tutor-language').value = language?.value || '';
      if (tutors.length) renderTutors();
      element('tutor-language').focus();
    });
    actions.append(tutorLink);
    return line;
  }));
}

function renderTutors() {
  const language = element('tutor-language').value;
  const level = element('tutor-level').value;
  const experience = Number(element('tutor-experience').value);
  const filtered = tutors.filter((tutor) =>
    (!language || tutor.languages_offered.includes(language)) &&
    (!level || tutor.language_level === level) && tutor.work_experience >= experience
  );
  if (!filtered.includes(selectedTutor)) selectedTutor = undefined;
  element('tutor-order').disabled = !selectedTutor;
  element('tutor-status').textContent = filtered.length ? '' : 'Репетиторы не найдены.';
  element('tutor-list').replaceChildren(...filtered.map((tutor) => {
    const selected = tutor === selectedTutor;
    const select = button(selected ? 'Выбран' : 'Выбрать', () => {
      selectedTutor = tutor;
      renderTutors();
      element('tutor-list').querySelector('[aria-pressed="true"]').focus();
    });
    select.setAttribute('aria-pressed', String(selected));
    const avatar = node('span', tutor.name.trim().slice(0, 1), 'avatar');
    avatar.setAttribute('role', 'img');
    avatar.setAttribute('aria-label', 'Фото отсутствует');
    const line = row([avatar, tutor.name, levelName(tutor.language_level),
      tutor.languages_spoken.join(', '), String(tutor.work_experience), String(tutor.price_per_hour), select]);
    line.classList.toggle('table-primary', selected);
    return line;
  }));
}

function filter(form, render) {
  element(form).addEventListener('submit', (event) => event.preventDefault());
  element(form).addEventListener('input', render);
}

filter('course-filters', () => {
  if (!courses.length) return;
  page = 1;
  renderCourses();
});
filter('tutor-filters', () => {
  if (tutors.length) renderTutors();
});
element('tutor-order').addEventListener('click', () => openEditor({ tutor: selectedTutor }));

async function loadCatalog() {
  element('course-status').textContent = 'Загрузка курсов…';
  element('tutor-status').textContent = 'Загрузка репетиторов…';
  await Promise.all([
    api('/courses').then((items) => {
      courses = items;
      renderCourses();
    }).catch((error) => {
      element('course-status').textContent = error.message;
    }),
    api('/tutors').then((items) => {
      tutors = items;
      const languages = [...new Set(tutors.flatMap((tutor) => tutor.languages_offered))].sort();
      for (const language of languages) {
        const option = node('option', language);
        option.value = language;
        element('tutor-language').append(option);
      }
      renderTutors();
    }).catch((error) => {
      element('tutor-status').textContent = error.message;
    })
  ]);
}

setupAccess(loadCatalog);
