// Единая точка доступа к данным сайта. Данные разделены по файлам, которые правит админка (/admin/):
// site.json — технические ключи (только в коде), contacts.json — контакты, about.json — «О компании».
// stats и accreditations живут в about.json, но нужны и на главной, поэтому подмешиваются сюда.
import base from '../data/site.json';
import contacts from '../data/contacts.json';
import about from '../data/about.json';

// На боевом хостинге заявки принимает только lead.php: FormSubmit — зарубежный сервис, ПДн через него не идут.
// DEPLOY_TARGET=production задаёт deploy-hoster.yml; там же сборка падает, если адрес FormSubmit попал в dist/.
const leadEmailEndpoint = process.env.DEPLOY_TARGET === 'production' ? '' : base.leadEmailEndpoint;

export const site = { ...base, ...contacts, leadEmailEndpoint, stats: about.stats, accreditations: about.accreditations };
export default site;
