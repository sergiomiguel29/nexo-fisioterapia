(() => {
  const api = window.Nexo;
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const node = (tag, value, className) => {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    if (className) element.className = className;
    return element;
  };
  const menu = $('.menu');
  function setMenu(open) {
    $('#links').classList.toggle('open',open);
    menu.setAttribute('aria-expanded',open);
  }
  menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
  all('#links a').forEach(link => link.onclick = () => setMenu(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
  function swap(img, file, alt) {
    const updated = img.cloneNode();
    updated.src = 'assets/' + file + '.webp';
    updated.alt = alt;
    img.replaceWith(updated);
  }
  all('.special-list details').forEach(details => {
    details.addEventListener('toggle', () => {
      if (details.open) swap($('#special-img'),details.dataset.image,details.dataset.alt);
    });
  });
  const slides = [
    ['studio','Estudio de fisioterapia con camillas y luz natural'],
    ['consultorio','Consultorio individual con camilla y ventana de piso a techo'],
    ['sala-movimiento','Sala de ejercicio terapéutico con barras y equipo de movilidad']
  ];
  all('[data-slide]').forEach(button => button.onclick = () => {
    const active = Number(button.dataset.slide);
    swap($('#gallery-img'),...slides[active]);
    $('#gallery-caption').textContent = button.querySelector('span').textContent;
    all('[data-slide]').forEach(control => control.setAttribute('aria-pressed',control === button));
  });
  const service = $('#service');
  const professional = $('#professional');
  const date = $('#date');
  const time = $('#time');
  const bookingForm = $('#booking-form');
  const requestResult = $('#request-result');

  function selectTime(value) {
    time.value = value;
    all('#slots button').forEach(button => button.setAttribute('aria-pressed',button.value === value));
    bookingForm.querySelector('[type=submit]').disabled = !value;
  }
  function updateTimes() {
    const savedTime = time.value;
    const slots = api.times(date.value,service.value,professional.value);
    time.replaceChildren(new Option(slots.length ? 'Elige un horario' : 'Sin horarios',''),
      ...slots.map(value => new Option(api.formatTime(value),value)));
    $('#availability-label').textContent = slots.length
      ? 'Horarios disponibles'
      : 'Sin disponibilidad para esta selección.';
    const items = slots.map(value => {
      const item = node('li');
      const button = node('button',api.formatTime(value));
      button.type = 'button';
      button.value = value;
      button.onclick = () => selectTime(value);
      item.append(button);
      return item;
    });
    $('#slots').replaceChildren(...items);
    selectTime(slots.includes(savedTime) ? savedTime : '');
  }
  function updateProfessionals(preferred = professional.value) {
    const people = api.professionals.filter(person => person.specialties.includes(service.value));
    professional.replaceChildren(...people.map(person => new Option(person.name,person.id)));
    if (people.some(person => person.id === preferred)) professional.value = preferred;
    updateTimes();
  }
  service.append(...api.services.map(value => new Option(value,value)));
  date.append(...api.dates().map(value => new Option(api.dayLabel(value),value)));
  [date,professional].forEach(control => control.onchange = () => {requestResult.textContent = ''; updateTimes();});
  service.onchange = () => {requestResult.textContent = ''; updateProfessionals();};
  time.onchange = () => selectTime(time.value);
  updateProfessionals();

  bookingForm.onsubmit = event => {
    event.preventDefault();
    const draft = Object.fromEntries(new FormData(bookingForm));
    try {
      api.request(draft);
      const person = api.professionals.find(person => person.id === draft.professional);
      requestResult.textContent = 'Solicitud de demostración registrada con ' + person.name + ' para el ' + api.dayLabel(draft.date) + ' a las ' + api.formatTime(draft.time) + '.';
      $('#patient').value = '';
      $('#email').value = '';
      updateTimes();
    } catch(error) {
      requestResult.textContent = error.message;
      updateTimes();
    }
  };

  const info = $('#info');
  const infoBody = $('#info-body');
  all('[data-info]').forEach(control => control.onclick = event => {
    event.preventDefault();
    const template = $(control.dataset.info || control.hash);
    infoBody.replaceChildren(template.content.cloneNode(true));
    infoBody.querySelector('h2').id = 'info-title';
    info.showModal();
  });
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-service],[data-person]');
    if (!link) return;
    requestResult.textContent = '';
    if (link.dataset.person) {
      const person = api.professionals.find(person => person.id === link.dataset.person);
      if (!person.specialties.includes(service.value)) service.value = person.specialties[0];
      updateProfessionals(person.id);
    } else {
      service.value = api.services[Number(link.dataset.service)];
      updateProfessionals();
    }
    if (info.open) info.close();
  });

  const chat = $('#chat-panel');
  const toggle = $('#chat-toggle');
  const input = $('#chat-input');
  const messages = $('#messages');
  const options = $('#chat-options');
  const chatSubmit = $('#chat-form button');
  let initialized = false;
  let waiting = false;
  let typingTimer;
  let typingIndicator;
  const homeOptions = [
    ['Consultar disponibilidad',startBooking],
    ['Horarios de atención',hours]
  ];
  function setChat(open) {
    chat.hidden = !open;
    toggle.setAttribute('aria-expanded',open);
    if (open) {
      if (!initialized) {
        initialized = true;
        say('Hola, soy el asistente de recepción de Nexo. ¿En qué puedo ayudarte hoy?',homeOptions);
      }
      $('#chat-close').focus();
    } else toggle.focus();
  }
  toggle.onclick = () => setChat(chat.hidden);
  all('[data-chat]').forEach(button => button.onclick = () => setChat(true));
  $('#chat-close').onclick = () => setChat(false);
  chat.onkeydown = event => {if (event.key === 'Escape') setChat(false);};
  function message(value, kind = '') {
    const item = node('p',value,'message ' + kind);
    messages.append(item);
    messages.scrollTop = messages.scrollHeight;
    return item;
  }
  function say(value, choices = homeOptions) {
    window.clearTimeout(typingTimer);
    typingIndicator?.remove();
    options.replaceChildren();
    waiting = true;
    chatSubmit.disabled = true;
    typingIndicator = message('Escribiendo…','typing');
    typingTimer = window.setTimeout(() => {
      typingIndicator.remove();
      message(value);
      choices.forEach(([label,action,enabled = true]) => {
        const button = node('button',label);
        button.disabled = !enabled;
        button.onclick = () => { message(label,'user'); action(); };
        options.append(button);
      });
      waiting = false;
      chatSubmit.disabled = false;
    },400);
  }
  function hours() {
    say('El horario de muestra es de lunes a viernes de 8:00 a 19:00 y los sábados de 9:00 a 13:00.');
  }
  function startBooking() {
    say('Con gusto. ¿Qué especialidad te gustaría consultar?', api.services.map(service => [service,() => chooseDate(service)]));
  }
  function chooseDate(service, offset = 0) {
    const days = api.dates();
    const choices = days.slice(offset,offset+4).map(day => [api.dayLabel(day),() => chooseTime(service,day)]);
    if (offset+4 < days.length) choices.push(['Ver más fechas',() => chooseDate(service,offset+4)]);
    if (offset) choices.push(['Fechas anteriores',() => chooseDate(service,Math.max(0,offset-4))]);
    say('¿Qué día te viene bien?',choices);
  }
  function chooseTime(service,date) {
    const slots = api.times(date,service);
    const available = slots.map(api.formatTime).join(' · ');
    say(slots.length
      ? 'Para ' + service.toLowerCase() + ', estos son los horarios de muestra del ' + api.dayLabel(date) + ': ' + available + '.'
      : 'No hay horarios para ese día. Podemos consultar otra fecha.', [
      ['Otra fecha',() => chooseDate(service)],
      ['Otra especialidad',startBooking]
    ]);
  }
  $('#chat-form').onsubmit = event => {
    event.preventDefault();
    const value = input.value.trim();
    if (waiting || !value) return;
    input.value = '';
    const intent = value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const hasId = /\b\d{8}\b/.test(intent);
    message(hasId ? '••••••••' : value,'user');
    if (hasId || /\bdni\b|contrase[nñ]a|cuenta|portal/.test(intent)) say('Puedes consultar los horarios directamente. Basta con elegir la especialidad y la fecha.');
    else if (/horario de atencion|a que hora (abren|cierran)/.test(intent)) hours();
    else if (/cita|reserv|horario|disponib/.test(intent)) startBooking();
    else say('Puedo ayudarte a consultar disponibilidad o ver el horario de atención. ¿Qué necesitas?');
  };
  const channels = {
    whatsapp: ['WhatsApp', value => 'https://wa.me/' + value],
    phone: ['teléfono', value => 'tel:' + value],
    instagram: ['Instagram', value => value],
    facebook: ['Facebook', value => value]
  };
  [$('#whatsapp'),...all('[data-contact]')].forEach(button => button.onclick = () => {
    const key = button.dataset.contact || 'whatsapp';
    const [label, url] = channels[key];
    const value = api.contact[key];
    if (value) {
      if (key === 'phone') window.location.href = url(value);
      else window.open(url(value),'_blank','noopener');
      return;
    }
    setChat(true);
    say('El canal de ' + label + ' está pendiente de configuración. Desde aquí puedes consultar horarios de demostración.');
  });
})();
