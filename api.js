/* Sustituye este adaptador por llamadas HTTP al conectar un servidor. */
(() => {
  const services = ['Fisioterapia deportiva', 'Fisioterapia musculoesquelética', 'Rehabilitación posoperatoria'];
  const professionals = [
    {id:'valeria',name:'Valeria Montes',specialties:[services[1]]},
    {id:'diego',name:'Diego Salazar',specialties:[services[0]]},
    {id:'camila',name:'Camila Rojas',specialties:[services[2]]},
    {id:'mateo',name:'Mateo Vega',specialties:[services[0],services[1]]}
  ];
  const pending = new Set();
  const slotKey = (professional,date,time) => [professional,date,time].join('/');
  const dateFormat = new Intl.DateTimeFormat('es-PE', {dateStyle:'long', timeZone:'UTC'});
  const limaDate = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Lima', year:'numeric', month:'2-digit', day:'2-digit'});
  const dayLabel = day => dateFormat.format(new Date(day + 'T12:00:00Z'));
  const formatTime = time => new Intl.DateTimeFormat('es-PE', {hour:'numeric', minute:'2-digit', timeZone:'UTC', hour12:true}).format(new Date('2000-01-01T' + time + ':00Z'));
  const dates = () => {
    const today = new Date(limaDate.format(new Date()) + 'T12:00:00Z');
    return Array.from({length:14}, (_, i) => {
      const day = new Date(+today + (i+1)*86400000);
      return day.getUTCDay() ? day.toISOString().slice(0,10) : null;
    }).filter(Boolean);
  };
  const times = (date, service, professional) => {
    if (!dates().includes(date)) return [];
    const saturday = new Date(date + 'T12:00:00Z').getUTCDay() === 6;
    const schedule = saturday ? ['09:00','10:30','12:00'] : ['08:30','10:00','12:00','15:30','17:30'];
    const eligible = professionals.filter(person =>
      person.specialties.includes(service) && (!professional || person.id === professional));
    return schedule.filter(time => eligible.some(person => !pending.has(slotKey(person.id,date,time))));
  };
  window.Nexo = {
    services, professionals, dates, times, dayLabel, formatTime,
    contact: {whatsapp:'',phone:'',instagram:'',facebook:''},
    request({service,professional,date,time,patient,email}) {
      if (patient.trim().length < 2 || !/^[^\s@]+@[^\s@]+$/.test(email)) throw Error('Revisa el nombre y el correo de prueba.');
      if (!professional || !times(date,service,professional).includes(time)) throw Error('Ese horario ya no está disponible.');
      pending.add(slotKey(professional,date,time));
    }
  };
})();
