import { Locale } from '../i18n/messages';
import { ItemRef, PortfolioContent, ProjectLink } from './content.model';

/**
 * The owner's real content, condensed from their English and Persian CVs. Each entry holds both languages side by side, so ids and
 * therefore URLs are identical in every language. To add an entry, append it here; images go in `public/assets`
 * and are referenced as `cover` / `gallery`. Optional parts that have no source are simply left empty.
 */
type Bi = Readonly<Record<Locale, string>>;
type BiList = Readonly<Record<Locale, readonly string[]>>;
const NONE: BiList = { en: [], fa: [] };
const same = (text: string): Bi => ({ en: text, fa: text });

const ORG = {
  zitel: same('Zitel'),
  virafarin: same('Virafarin'),
  daba: { en: 'Imen Daba Parsian', fa: 'ایمن دابا پارسیان' },
  tavanir: { en: 'Tavanir (Iran Power Industry)', fa: 'توانیر (صنعت برق ایران)' },
  openSource: { en: 'Open source', fa: 'متن‌باز' },
} satisfies Record<string, Bi>;

const GROUPS: readonly { id: string; name: Bi }[] = [
  { id: 'telecom', name: { en: 'Telecom & Observability', fa: 'مخابرات و پایش' } },
  { id: 'business', name: { en: 'Business & Education', fa: 'کسب‌وکار و آموزش' } },
  { id: 'open-source', name: { en: 'Open Source', fa: 'متن‌باز' } },
  { id: 'daba', name: { en: 'Imen Daba Parsian products', fa: 'محصولات ایمن دابا پارسیان' } },
  { id: 'public-sector', name: { en: 'Power industry', fa: 'صنعت برق' } },
  { id: 'more', name: { en: 'Additional products', fa: 'محصولات دیگر' } },
];

interface ProjectSource {
  readonly id: string;
  readonly group: string;
  readonly org: Bi | null;
  readonly title: Bi;
  readonly summary: Bi;
  readonly overview: Bi;
  readonly contribution: Bi | null;
  readonly technologies: readonly string[];
  readonly outcomes?: BiList;
  readonly links?: readonly ProjectLink[];
}

const PROJECTS: readonly ProjectSource[] = [
  {
    id: 'iris', group: 'telecom', org: ORG.zitel, title: same('IRIS'), technologies: ['Angular', 'RxJS', 'Signals'],
    summary: { en: 'Telecom monitoring platform for KPI analytics, network topology and maps.', fa: 'پلتفرم پایش مخابراتی برای تحلیل KPI، توپولوژی شبکه و نقشه.' },
    overview: {
      en: 'A modular telecommunications platform with complex network monitoring, time-series KPI analytics, topology visualization and geospatial workflows.',
      fa: 'پلتفرم مخابراتی ماژولار برای پایش شبکه، تحلیل سری زمانی KPIها، نمایش توپولوژی شبکه و بررسی زیرساخت روی نقشه.',
    },
    contribution: {
      en: 'Co-led the Angular architecture and engineering execution, and reduced duplicated code with shared services and reusable components.',
      fa: 'مشارکت در هدایت معماری Angular و اجرای مهندسی محصول، و کاهش تکرار کد با طراحی سرویس‌های مشترک و کامپوننت‌های قابل استفاده مجدد.',
    },
  },
  {
    id: 'nms', group: 'telecom', org: ORG.zitel, title: same('NMS'), technologies: ['Angular', 'RxJS', 'Signals'],
    summary: { en: 'Network monitoring dashboards for long-running operational use.', fa: 'داشبوردهای پایش شبکه برای استفاده عملیاتی طولانی‌مدت.' },
    overview: {
      en: 'Telecom monitoring product with dashboards that track KPI trends, visualize network topology and follow infrastructure on interactive maps.',
      fa: 'محصول پایش مخابراتی با داشبوردهایی برای روند تغییرات KPIها، نمایش توپولوژی شبکه و وضعیت زیرساخت روی نقشه تعاملی.',
    },
    contribution: {
      en: 'Co-led frontend development, shaping a modular Angular architecture for long-term maintainability.',
      fa: 'مشارکت در هدایت توسعه Frontend با تمرکز بر معماری ماژولار Angular و قابلیت نگهداری در بلندمدت.',
    },
  },
  {
    id: 'sme', group: 'telecom', org: ORG.virafarin, title: same('SME'), technologies: ['Angular'],
    summary: { en: 'Enterprise monitoring and operational dashboards.', fa: 'پایش سازمانی و داشبوردهای عملیاتی.' },
    overview: {
      en: 'Part of the telecom and observability product group: enterprise monitoring and operational dashboards.',
      fa: 'بخشی از گروه محصولات مخابرات و پایش: پایش سازمانی و داشبوردهای عملیاتی.',
    },
    contribution: {
      en: 'Lead frontend engineering and contribute to architecture: maintainable Angular features, shared UI components and design-system patterns.',
      fa: 'هدایت مهندسی Frontend و مشارکت در معماری: قابلیت‌های Angular قابل نگهداری، کامپوننت‌های مشترک و الگوهای Design System.',
    },
  },
  {
    id: 'peformi', group: 'business', org: ORG.virafarin, title: same('Peformi'), technologies: ['Angular'],
    summary: { en: 'Modular enterprise application with dynamic business workflows.', fa: 'نرم‌افزار سازمانی ماژولار با گردش‌کارهای پویای کسب‌وکار.' },
    overview: {
      en: 'A modular enterprise application built around complex, dynamic business workflows.',
      fa: 'نرم‌افزار سازمانی ماژولار بر پایه گردش‌کارهای پیچیده و پویای کسب‌وکار.',
    },
    contribution: {
      en: 'Lead frontend engineering and contribute to architecture, shared UI components and design-system patterns.',
      fa: 'هدایت مهندسی Frontend و مشارکت در معماری، کامپوننت‌های مشترک و الگوهای Design System.',
    },
  },
  {
    id: 'mtoips', group: 'business', org: ORG.virafarin, title: same('MTOIPS'), technologies: ['Angular'],
    summary: { en: 'Enterprise application for complex digital-service workflows.', fa: 'نرم‌افزار سازمانی برای گردش‌کارهای پیچیده خدمات دیجیتال.' },
    overview: {
      en: 'A modular enterprise application covering complex business and digital-service workflows.',
      fa: 'نرم‌افزار سازمانی ماژولار برای گردش‌کارهای پیچیده کسب‌وکار و خدمات دیجیتال.',
    },
    contribution: {
      en: 'Lead frontend engineering and contribute to architecture, shared UI components and design-system patterns.',
      fa: 'هدایت مهندسی Frontend و مشارکت در معماری، کامپوننت‌های مشترک و الگوهای Design System.',
    },
  },
  {
    id: 'security-guardian', group: 'open-source', org: ORG.openSource, title: same('Security Guardian'), technologies: ['Claude Code', 'Codex', 'Gemini CLI'],
    summary: { en: 'Stack-aware security auditing for Claude Code, Codex and Gemini CLI.', fa: 'ممیزی امنیتی متناسب با فناوری پروژه برای Claude Code، Codex و Gemini CLI.' },
    overview: {
      en: 'An open-source tool that tailors security audits to each project’s technology stack, tracks findings across versions and documents remediation outcomes.',
      fa: 'ابزاری متن‌باز که ممیزی امنیتی را با فناوری‌های هر پروژه تطبیق می‌دهد، یافته‌ها را در نسخه‌های مختلف پیگیری و نتیجه اصلاحات را مستند می‌کند.',
    },
    contribution: {
      en: 'Designed and built the project: structured controls, guided remediation, evidence-based verification and versioned findings.',
      fa: 'طراحی و توسعه پروژه: کنترل‌های ساختاریافته، اصلاح گام‌به‌گام، راستی‌آزمایی مبتنی بر شواهد و یافته‌های نسخه‌بندی‌شده.',
    },
    links: [{ label: 'github.com/omidkh68/security-guardian', url: 'https://github.com/omidkh68/security-guardian' }],
  },
  {
    id: 'shamsi-calendar', group: 'open-source', org: ORG.openSource, title: same('KDE Plasma Shamsi Calendar'), technologies: ['KDE Plasma'],
    summary: { en: 'Upstream fix for incorrect panel time formatting.', fa: 'اصلاح نمایش نادرست ساعت در پنل، پذیرفته‌شده در مخزن اصلی.' },
    overview: { en: 'An open-source Persian calendar widget for the KDE Plasma desktop.', fa: 'ویجت متن‌باز تقویم شمسی برای دسکتاپ KDE Plasma.' },
    contribution: {
      en: 'Contributed a fix for incorrect panel time formatting through improved DateTime handling.',
      fa: 'اصلاح قالب‌بندی نادرست ساعت در پنل با بهبود پردازش DateTime.',
    },
    outcomes: { en: ['Merged upstream by the maintainers (PR #43).'], fa: ['پذیرش و ادغام در مخزن اصلی پروژه (PR #43).'] },
    links: [{ label: 'github.com/omidkh68/shamsi-calendar-plasmoid', url: 'https://github.com/omidkh68/shamsi-calendar-plasmoid' }],
  },
  {
    id: 'oneoffice', group: 'daba', org: ORG.daba, title: same('Oneoffice'), technologies: ['Microservices'],
    summary: { en: 'Projects, events, online meetings, chat and softphone in one platform.', fa: 'پروژه، رویداد، جلسه آنلاین، گفت‌وگو و تلفن نرم‌افزاری در یک پلتفرم.' },
    overview: {
      en: 'A microservices-based platform combining project and event management, video conferencing, virtual classrooms, chat and softphone services.',
      fa: 'پلتفرمی با معماری Microservices برای مدیریت پروژه‌ها و رویدادها، برگزاری جلسه‌ها و کلاس‌های آنلاین، گفت‌وگو و تلفن نرم‌افزاری در محیطی یکپارچه.',
    },
    contribution: { en: 'Led the frontend team and developed features.', fa: 'هدایت تیم Frontend و مشارکت در توسعه قابلیت‌ها.' },
  },
  {
    id: 'pbx', group: 'daba', org: ORG.daba, title: same('PBX'), technologies: [],
    summary: { en: 'Softphone management console.', fa: 'پنل مدیریت تلفن نرم‌افزاری.' },
    overview: { en: 'A management console for softphone services.', fa: 'پنل مدیریت سرویس‌های تلفن نرم‌افزاری.' },
    contribution: { en: 'Led the frontend team and built the console.', fa: 'هدایت تیم Frontend و توسعه پنل مدیریت.' },
  },
  {
    id: 'project-management', group: 'daba', org: ORG.daba, title: { en: 'Project Management', fa: 'مدیریت پروژه' }, technologies: [],
    summary: { en: 'Task planning and tracking.', fa: 'برنامه‌ریزی و پیگیری فعالیت‌ها.' },
    overview: { en: 'A tool for planning and tracking project tasks.', fa: 'سامانه‌ای برای برنامه‌ریزی و پیگیری فعالیت‌های پروژه.' },
    contribution: { en: 'Contributed to development.', fa: 'مشارکت در توسعه سامانه.' },
  },
  {
    id: 'attendance', group: 'daba', org: ORG.daba, title: { en: 'Attendance', fa: 'حضور و غیاب (Attendance)' }, technologies: [],
    summary: { en: 'Employee time tracking.', fa: 'ثبت و بررسی ساعات کاری کارکنان.' },
    overview: { en: 'An employee time-tracking system.', fa: 'سامانه ثبت و بررسی ساعات کاری کارکنان.' },
    contribution: { en: 'Built the frontend.', fa: 'پیاده‌سازی Frontend سامانه.' },
  },
  {
    id: 'netband', group: 'daba', org: ORG.daba, title: same('Netband'), technologies: [],
    summary: { en: 'Internet usage tracking per user.', fa: 'مدیریت و محاسبه مصرف اینترنت کاربران.' },
    overview: { en: 'A system for tracking and managing each user’s internet usage.', fa: 'سامانه مدیریت و محاسبه مصرف اینترنت کاربران شبکه.' },
    contribution: { en: 'Contributed to development.', fa: 'مشارکت در توسعه سامانه.' },
  },
  {
    id: 'amoozan', group: 'daba', org: ORG.daba, title: same('Amoozan'), technologies: [],
    summary: { en: 'Online learning platform.', fa: 'سامانه آموزش آنلاین.' },
    overview: { en: 'A web-based online learning platform.', fa: 'سامانه آموزش آنلاین تحت وب.' },
    contribution: { en: 'Managed the frontend team and contributed to development.', fa: 'مدیریت تیم Frontend و مشارکت در توسعه.' },
  },
  {
    id: 'tolidat', group: 'daba', org: ORG.daba, title: same('Tolidat'), technologies: [],
    summary: { en: 'Business directory of products and services.', fa: 'معرفی کسب‌وکارها، محصولات و خدمات آن‌ها.' },
    overview: { en: 'A business directory listing products and services.', fa: 'وب‌سایت معرفی کسب‌وکارها و ارائه اطلاعات محصولات و خدمات آن‌ها.' },
    contribution: { en: 'Managed the frontend team and contributed to development.', fa: 'مدیریت تیم Frontend و مشارکت در توسعه.' },
  },
  {
    id: 'otobon', group: 'daba', org: ORG.daba, title: same('Otobon'), technologies: [],
    summary: { en: 'Vehicle search and technical specifications.', fa: 'جست‌وجوی خودرو و مشخصات فنی.' },
    overview: { en: 'A website for searching vehicles by make and model and viewing their technical specifications.', fa: 'وب‌سایت جست‌وجو و بررسی خودروها بر اساس برند و مدل، همراه با مشخصات فنی هر خودرو.' },
    contribution: { en: 'Built the frontend.', fa: 'توسعه Frontend وب‌سایت.' },
  },
  {
    id: 'dabacrm', group: 'daba', org: ORG.daba, title: same('DabaCRM'), technologies: [],
    summary: { en: 'The company’s CRM system.', fa: 'سامانه مدیریت ارتباط با مشتریان شرکت.' },
    overview: { en: 'The company’s customer relationship management system.', fa: 'سامانه مدیریت ارتباط با مشتریان شرکت.' },
    contribution: { en: 'Developed the frontend.', fa: 'توسعه Frontend سامانه.' },
  },
  {
    id: 'dabacenter', group: 'daba', org: ORG.daba, title: same('Dabacenter.ir'), technologies: [],
    summary: { en: 'Company website for its services.', fa: 'وب‌سایت رسمی معرفی خدمات شرکت.' },
    overview: {
      en: 'Website presenting Imen Daba Parsian’s network infrastructure, consulting and software development services.',
      fa: 'وب‌سایت رسمی برای معرفی خدمات ایمن دابا پارسیان در زیرساخت شبکه، مشاوره و توسعه نرم‌افزار.',
    },
    contribution: { en: 'Built the website.', fa: 'توسعه وب‌سایت.' },
  },
  {
    id: 'tavanir-website', group: 'public-sector', org: ORG.tavanir, title: { en: 'Tavanir official website', fa: 'وب‌سایت رسمی توانیر' }, technologies: [],
    summary: { en: 'Public information platform for Iran’s electricity sector.', fa: 'مرجع اطلاع‌رسانی عمومی صنعت برق ایران.' },
    overview: {
      en: 'The official website (tavanir.org.ir), a central public information platform for electricity generation, transmission and distribution in Iran.',
      fa: 'وب‌سایت رسمی (tavanir.org.ir) به‌عنوان مرجع اطلاع‌رسانی در حوزه تولید، انتقال و توزیع نیروی برق ایران.',
    },
    contribution: { en: 'Designed and implemented the website.', fa: 'طراحی و پیاده‌سازی وب‌سایت.' },
  },
  {
    id: 'hr-automation', group: 'public-sector', org: ORG.tavanir, title: { en: 'Human Resources Automation', fa: 'اتوماسیون منابع انسانی' }, technologies: [],
    summary: { en: 'Enterprise web application for HR processes.', fa: 'نرم‌افزار تحت وب برای فرایندهای منابع انسانی.' },
    overview: {
      en: 'An enterprise web application intended to standardize HR processes across Tavanir and its subsidiaries, replacing paper-based steps with automated workflows.',
      fa: 'نرم‌افزار سازمانی تحت وب با هدف یکپارچه‌سازی فرایندهای منابع انسانی در توانیر و شرکت‌های زیرمجموعه و مکانیزه‌کردن فرایندهای کاغذی.',
    },
    contribution: { en: 'Contributed to design and development.', fa: 'مشارکت در طراحی و توسعه سامانه.' },
  },
  {
    id: 'more-products', group: 'more', org: null, title: { en: 'More products', fa: 'محصولات بیشتر' }, technologies: [],
    summary: { en: 'Skycore, Teletraining, Eventicko, Iran Africa, Datis and others.', fa: 'Skycore، Teletraining، Eventicko، Iran Africa، Datis و چند محصول دیگر.' },
    overview: {
      en: 'Skycore (telecom and observability); Teletraining and Eventicko (business and education); Iran Africa, Datis, Farhikhtegan, Horizon Networks Plus, 4Smile, AmericanBusinessCard and Bizcard.',
      fa: 'Skycore (مخابرات و پایش)؛ Teletraining و Eventicko (کسب‌وکار و آموزش)؛ Iran Africa، Datis، Farhikhtegan، Horizon Networks Plus، 4Smile، AmericanBusinessCard و Bizcard.',
    },
    contribution: null,
  },
];

interface ExperienceSource {
  readonly id: string;
  readonly role: Bi;
  readonly org: Bi;
  readonly period: Bi;
  readonly summary: Bi;
  readonly responsibilities: BiList;
  readonly achievements: BiList;
  readonly technologies: readonly string[];
}

const EXPERIENCE: readonly ExperienceSource[] = [
  {
    id: 'zitel', org: ORG.zitel, period: { en: '2022 – Present', fa: '۲۰۲۲ – اکنون' },
    role: { en: 'Frontend Tech Lead / Full-Stack Software Engineer', fa: 'سرپرست فنی Frontend / مهندس نرم‌افزار Full-Stack' },
    summary: {
      en: 'Co-lead Angular architecture and engineering execution for the IRIS and NMS telecom platforms.',
      fa: 'مشارکت در هدایت معماری Angular و اجرای مهندسی پلتفرم‌های مخابراتی IRIS و NMS.',
    },
    responsibilities: {
      en: [
        'Build modular platforms for network monitoring, KPI analytics, topology visualization and geospatial workflows.',
        'Optimize data-intensive interfaces with targeted change detection, lazy loading, bundle and rendering analysis, and virtual scrolling; assess Core Web Vitals.',
        'Engineer lifecycle-safe RxJS and Signals workflows and manage subscriptions, timers, listeners and real-time connections in long-running dashboards.',
        'Design shared services, abstract base classes and metadata-driven UI patterns, and coordinate concurrent API requests and real-time data.',
        'Guide engineering standards, secure frontend practices, code reviews, architecture documentation, CI/CD and releases; mentor developers and work across Backend, QA, Product and UI/UX.',
      ],
      fa: [
        'توسعه پلتفرم‌های ماژولار برای پایش شبکه، تحلیل KPI، نمایش توپولوژی و گردش‌کارهای مکانی.',
        'بهینه‌سازی رابط‌های داده‌محور با کنترل Change Detection، Lazy Loading، تحلیل Bundle و Rendering و Virtual Scrolling، همراه با ارزیابی Core Web Vitals.',
        'طراحی گردش‌کارهای ایمن از نظر چرخه حیات با RxJS و Signals و مدیریت Subscriptionها، Timerها، Listenerها و اتصال‌های Real-time در داشبوردهای طولانی‌مدت.',
        'طراحی سرویس‌های مشترک، کلاس‌های پایه انتزاعی و الگوهای Metadata-Driven UI و هماهنگ‌سازی درخواست‌های هم‌زمان API و داده‌های Real-time.',
        'هدایت استانداردهای مهندسی، شیوه‌های امن Frontend، بازبینی کد، مستندسازی معماری، CI/CD و انتشار؛ راهنمایی توسعه‌دهندگان و همکاری با تیم‌های Backend، QA، Product و UI/UX.',
      ],
    },
    achievements: {
      en: [
        'Improved the stability of long-running dashboards by fixing memory leaks found through heap snapshots and resolving race conditions.',
        'Reduced initial bundle size and improved responsiveness in large data tables.',
      ],
      fa: [
        'افزایش پایداری داشبوردهای طولانی‌مدت با شناسایی Memory Leak از طریق Heap Snapshot و رفع Race Condition.',
        'کاهش حجم Bundle اولیه و بهبود سرعت تعامل با جدول‌های بزرگ.',
      ],
    },
    technologies: ['Angular', 'RxJS', 'Signals', 'CI/CD'],
  },
  {
    id: 'virafarin', org: { en: 'Virafarin (Remote)', fa: 'Virafarin (دورکاری)' }, period: { en: '2022 – Present', fa: '۲۰۲۲ – اکنون' },
    role: { en: 'Frontend Tech Lead / Software Engineer', fa: 'سرپرست فنی Frontend / مهندس نرم‌افزار' },
    summary: {
      en: 'Lead frontend engineering and contribute to architecture for Peformi, SME and MTOIPS.',
      fa: 'هدایت مهندسی Frontend و مشارکت در معماری محصولات Peformi، SME و MTOIPS.',
    },
    responsibilities: {
      en: [
        'Shape maintainable Angular features, shared UI components, design-system patterns and dynamic business workflows.',
        'Apply rendering and bundle profiling, lifecycle-aware resource management, heap analysis and race-condition controls.',
        'Build secure, reactive API and real-time workflows with consistent application state.',
        'Use Claude Code and OpenAI Codex to plan, implement, refactor, troubleshoot and test production changes, reviewing agent output critically and keeping ownership of merged code.',
        'Coordinate code reviews, documentation, GitLab CI/CD and Docker workflows, and AI-assisted unit, integration, smoke and Playwright E2E testing.',
      ],
      fa: [
        'توسعه قابلیت‌های Angular قابل نگهداری، کامپوننت‌های مشترک، الگوهای Design System و گردش‌کارهای پویای کسب‌وکار.',
        'استفاده از پروفایل Rendering و Bundle، مدیریت منابع متناسب با چرخه حیات، تحلیل Heap و کنترل Race Condition.',
        'توسعه گردش‌کارهای امن و واکنش‌گرای API و Real-time با State سازگار.',
        'استفاده از Claude Code و OpenAI Codex برای برنامه‌ریزی، پیاده‌سازی، بازآرایی، عیب‌یابی و آزمون تغییرات، همراه با بازبینی انتقادی خروجی و پذیرش مسئولیت کد نهایی.',
        'هماهنگی بازبینی کد، مستندسازی، GitLab CI/CD و Docker و آزمون‌های Unit، Integration، Smoke و Playwright E2E با کمک هوش مصنوعی.',
      ],
    },
    achievements: {
      en: ['Migrated more than 200 application modules from Angular 16 to Angular 22 while preserving production functionality and compatibility.'],
      fa: ['مهاجرت بیش از ۲۰۰ ماژول از Angular 16 به Angular 22 با حفظ عملکرد و سازگاری قابلیت‌های موجود در محیط عملیاتی.'],
    },
    technologies: ['Angular 22', 'GitLab CI/CD', 'Docker', 'Playwright', 'Claude Code', 'OpenAI Codex'],
  },
  {
    id: 'imen-daba-parsian', org: ORG.daba, period: { en: '2012 – 2024', fa: '۲۰۱۲ – ۲۰۲۴' },
    role: { en: 'Software Engineer / Technical Lead', fa: 'مهندس نرم‌افزار / سرپرست فنی' },
    summary: {
      en: 'Delivered and maintained business-critical production software, from full-stack development to technical and executive leadership.',
      fa: 'توسعه و نگهداری نرم‌افزارهای حیاتی کسب‌وکار، از توسعه Full-Stack تا رهبری فنی و مدیریت اجرایی.',
    },
    responsibilities: {
      en: [
        'Built and managed the software team, ran technical interviews and matched engineers to projects.',
        'Translated business requirements into product plans, estimated effort, prioritized features and scheduled releases.',
        'Led code reviews focused on design quality and maintainability, and mentored engineers.',
        'Contributed directly to more than 10 projects across architecture, full-stack development, maintenance and support.',
        'Improved production stability by diagnosing and fixing memory leaks, and helped modernize the frontend architecture.',
      ],
      fa: [
        'تشکیل و مدیریت تیم نرم‌افزار، برگزاری مصاحبه‌های فنی و تقسیم مسئولیت‌ها بر اساس نیاز هر پروژه.',
        'تبدیل نیازهای کسب‌وکار به برنامه محصول، برآورد حجم کار، اولویت‌بندی قابلیت‌ها و برنامه‌ریزی انتشار.',
        'هدایت بازبینی کد با تمرکز بر کیفیت طراحی و قابلیت نگهداری و راهنمایی اعضای تیم.',
        'مشارکت مستقیم در بیش از ۱۰ پروژه، از طراحی معماری و توسعه Full-Stack تا نگهداری و پشتیبانی.',
        'بهبود پایداری نرم‌افزارهای در حال بهره‌برداری با رفع Memory Leak و مشارکت در نوسازی معماری Frontend.',
      ],
    },
    achievements: {
      en: ['Joined the design and development team in 2012.', 'Appointed CEO in 2015; reappointed as CEO and board member in 2018 and 2021.'],
      fa: ['آغاز همکاری با تیم طراحی و توسعه در سال ۲۰۱۲.', 'انتخاب به‌عنوان مدیرعامل در ۲۰۱۵ و انتخاب مجدد به‌عنوان مدیرعامل و عضو هیئت‌مدیره در ۲۰۱۸ و ۲۰۲۱.'],
    },
    technologies: [],
  },
  {
    id: 'tavanir', org: ORG.tavanir, period: { en: '2007 – 2017', fa: '۲۰۰۷ – ۲۰۱۷' },
    role: { en: 'Software Engineer', fa: 'مهندس نرم‌افزار' },
    summary: {
      en: 'Developed an organizational HR system, the official website and web applications for departments and related units.',
      fa: 'توسعه سامانه منابع انسانی، وب‌سایت رسمی و نرم‌افزارهای تحت وب برای معاونت‌ها و واحدهای مختلف.',
    },
    responsibilities: {
      en: [
        'Designed internal websites for departments and organizational units around their own requirements.',
        'Developed a custom content management system for publishing and maintaining organizational websites.',
        'Built enterprise web applications and integrated systems through web services.',
        'Contributed to legacy modernization and refactoring; maintained and supported production applications.',
        'Trained software interns, wrote technical documentation and delivered end-user training.',
      ],
      fa: [
        'طراحی وب‌سایت‌های درون‌سازمانی برای معاونت‌ها و واحدها متناسب با نیاز هر بخش.',
        'توسعه CMS اختصاصی برای مدیریت و انتشار محتوای وب‌سایت‌های سازمانی.',
        'توسعه نرم‌افزارهای سازمانی تحت وب و یکپارچه‌سازی سامانه‌ها از طریق Web Service.',
        'مشارکت در نوسازی و بازآرایی سیستم‌های قدیمی و نگهداری و پشتیبانی نرم‌افزارهای عملیاتی.',
        'آموزش کارآموزان توسعه نرم‌افزار، مستندسازی فنی و آموزش کاربران سازمان.',
      ],
    },
    achievements: NONE,
    technologies: ['PHP', 'JavaScript', 'jQuery', 'AJAX'],
  },
];

const EDUCATION: readonly { id: string; degree: Bi; school: Bi; period: Bi }[] = [
  {
    id: 'bachelor',
    degree: { en: 'Bachelor’s Degree in Software Engineering', fa: 'کارشناسی مهندسی کامپیوتر، گرایش نرم‌افزار' },
    school: { en: 'Islamic Azad University, Tehran North', fa: 'دانشگاه آزاد اسلامی، واحد تهران شمال' },
    period: { en: '2014', fa: '۲۰۱۴' },
  },
];

/** `about` / `usedIn` are only filled where the CVs state how and where the skill was applied. */
interface SkillSource {
  readonly name: string | Bi;
  readonly id?: string;
  readonly about?: Bi;
  readonly usedIn?: readonly ItemRef[];
}
const exp = (id: string): ItemRef => ({ section: 'experience', id });
const proj = (id: string): ItemRef => ({ section: 'projects', id });
const plain = (...names: string[]): SkillSource[] => names.map((name) => ({ name }));

const SKILLS: readonly { id: string; name: Bi; skills: readonly SkillSource[] }[] = [
  {
    id: 'frontend', name: { en: 'Frontend & UI', fa: 'Frontend و رابط کاربری' },
    skills: [
      { id: 'angular', name: 'Angular (v22)', usedIn: [exp('zitel'), exp('virafarin'), proj('iris'), proj('nms')],
        about: { en: 'Architecture and delivery of modular enterprise platforms, including the migration of more than 200 modules from Angular 16 to 22.', fa: 'معماری و توسعه پلتفرم‌های سازمانی ماژولار، از جمله مهاجرت بیش از ۲۰۰ ماژول از Angular 16 به 22.' } },
      { id: 'rxjs-signals', name: 'RxJS & Signals', usedIn: [exp('zitel'), exp('virafarin')],
        about: { en: 'Lifecycle-safe reactive workflows for long-running, real-time dashboards.', fa: 'گردش‌کارهای واکنش‌گرا و ایمن از نظر چرخه حیات برای داشبوردهای Real-time طولانی‌مدت.' } },
      ...plain('TypeScript', 'JavaScript (ES6+)', 'Standalone Components', 'OnPush', 'Angular Routing', 'Signal Forms', 'Reactive Forms', 'Custom Validators', 'HTML5', 'CSS3 / SCSS', 'Responsive & RTL UI', 'Material', 'Tailwind CSS'),
    ],
  },
  {
    id: 'architecture', name: { en: 'Architecture & Engineering', fa: 'معماری و مهندسی' },
    skills: [
      { id: 'design-systems', name: 'Design Systems', usedIn: [exp('virafarin'), proj('peformi')],
        about: { en: 'Shared component libraries and patterns that keep UI behaviour and styling consistent across features.', fa: 'کتابخانه‌های کامپوننت مشترک و الگوهایی برای یکپارچگی ظاهر و رفتار رابط کاربری.' } },
      { id: 'metadata-driven-ui', name: 'Metadata-Driven UI', usedIn: [exp('zitel'), exp('virafarin')],
        about: { en: 'Metadata-driven forms and UI patterns that simplify development and reduce duplicated logic.', fa: 'فرم‌ها و الگوهای مبتنی بر Metadata برای ساده‌سازی توسعه و کاهش منطق تکراری.' } },
      ...plain('Modular feature architecture', 'Clean Code', 'SOLID', 'OOP / Design Patterns', 'Dependency Injection', 'Shared Services', 'Component Libraries', 'Dynamic Forms', 'Legacy modernization'),
    ],
  },
  {
    id: 'performance', name: { en: 'Performance & Reliability', fa: 'عملکرد و پایداری' },
    skills: [
      { id: 'memory-leaks', name: 'Memory Leak Remediation', usedIn: [exp('zitel'), exp('imen-daba-parsian')],
        about: { en: 'Heap snapshot analysis and fixes for leaks in long-running production dashboards.', fa: 'تحلیل Heap Snapshot و رفع نشت حافظه در داشبوردهای عملیاتی طولانی‌مدت.' } },
      { id: 'rendering-profiling', name: 'Rendering Profiling', usedIn: [exp('zitel'), exp('virafarin')],
        about: { en: 'Targeted change detection, bundle and rendering analysis, and virtual scrolling for data-intensive screens.', fa: 'کنترل Change Detection، تحلیل Bundle و Rendering و Virtual Scrolling برای صفحه‌های داده‌محور.' } },
      ...plain('Lazy Loading', 'Code Splitting', 'Bundle Analysis', 'Virtual Scrolling', 'Core Web Vitals', 'Lifecycle Management', 'Sentry'),
    ],
  },
  {
    id: 'apis', name: { en: 'APIs, Real-Time & Security', fa: 'API، Real-time و امنیت' },
    skills: [
      { id: 'race-conditions', name: 'RxJS Concurrency', usedIn: [exp('zitel'), exp('virafarin')],
        about: { en: 'Coordinating concurrent API requests and real-time updates to prevent race conditions and stale responses.', fa: 'هماهنگی درخواست‌های هم‌زمان API و داده‌های Real-time برای جلوگیری از Race Condition و پاسخ‌های قدیمی.' } },
      ...plain('REST', 'GraphQL', 'HTTP Interceptors', 'Token Refresh', 'JWT', 'OAuth2 / SSO', 'XSS-safe rendering', 'WebSocket', 'SSE', 'Node.js', 'NestJS', 'PostgreSQL', 'MySQL'),
    ],
  },
  {
    id: 'delivery', name: { en: 'Testing, DevOps & AI', fa: 'آزمون، DevOps و هوش مصنوعی' },
    skills: [
      { id: 'ai-assisted-engineering', name: 'Claude Code & OpenAI Codex', usedIn: [exp('virafarin'), proj('security-guardian')],
        about: { en: 'Planning, implementing, refactoring and testing production changes with human review and full ownership of merged code.', fa: 'برنامه‌ریزی، پیاده‌سازی، بازآرایی و آزمون تغییرات با بازبینی انسانی و پذیرش کامل مسئولیت کد نهایی.' } },
      { id: 'playwright', name: 'Playwright E2E', usedIn: [exp('virafarin')],
        about: { en: 'End-to-end coverage alongside unit, integration and smoke tests to catch regressions before release.', fa: 'آزمون سرتاسری در کنار آزمون‌های Unit، Integration و Smoke برای یافتن خطا پیش از انتشار.' } },
      ...plain('Unit / Integration / Smoke tests', 'Git PR/MR workflows', 'Docker', 'GitLab CI/CD', 'Custom AI skills', 'Secure prompting'),
    ],
  },
  {
    id: 'visualization', name: { en: 'Visualization & Platforms', fa: 'مصورسازی و پلتفرم‌ها' },
    skills: [
      { id: 'topology-dashboards', name: 'KPI & topology dashboards', usedIn: [proj('iris'), proj('nms')],
        about: { en: 'KPI trends, network topology and infrastructure maps for telecom operations.', fa: 'روند KPIها، توپولوژی شبکه و نقشه زیرساخت برای عملیات مخابراتی.' } },
      ...plain('ECharts', 'Highcharts', 'Mapbox', 'MapLibre', 'Konva', 'Angular SSR / Hydration', 'PWA', 'Service Workers', 'Fintech / payment workflows'),
    ],
  },
];

const CONTACTS: readonly { id: string; label: Bi; value: string; href: string; note: Bi }[] = [
  { id: 'email', label: { en: 'Email', fa: 'ایمیل' }, value: 'omidkh68@gmail.com', href: 'mailto:omidkh68@gmail.com', note: { en: 'Write to me directly.', fa: 'ارسال مستقیم پیام.' } },
  { id: 'linkedin', label: { en: 'LinkedIn', fa: 'لینکدین' }, value: 'linkedin.com/in/omidkhosrojerdi', href: 'https://www.linkedin.com/in/omidkhosrojerdi', note: { en: 'Professional profile.', fa: 'پروفایل حرفه‌ای.' } },
  { id: 'github', label: { en: 'GitHub', fa: 'گیت‌هاب' }, value: 'github.com/omidkh68', href: 'https://github.com/omidkh68', note: { en: 'Open-source work.', fa: 'فعالیت‌های متن‌باز.' } },
  { id: 'telegram', label: { en: 'Telegram', fa: 'تلگرام' }, value: 't.me/angularcafe', href: 'https://t.me/angularcafe', note: { en: 'Angular Café on Telegram.', fa: 'Angular Café در تلگرام.' } },
];

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function build(l: Locale): PortfolioContent {
  return {
    profile: {
      fullName: { en: 'Omid Khosrojerdi', fa: 'امید خسروجردی' }[l],
      title: { en: 'Full-Stack Software Engineer | Frontend Tech Lead', fa: 'مهندس نرم‌افزار Full-Stack | سرپرست فنی Frontend' }[l],
      summary: {
        en: 'I have spent 15+ years building enterprise applications and leading frontend teams. My focus is scalable Angular architecture, real-time systems, performance and memory optimization, and reusable UI platforms. I use Claude Code and OpenAI Codex in production work and stay responsible for the quality, security and verification of what ships.',
        fa: 'بیش از ۱۵ سال است که نرم‌افزارهای سازمانی می‌سازم و تیم‌های Frontend را هدایت می‌کنم. تمرکزم بر معماری مقیاس‌پذیر Angular، سیستم‌های Real-time، بهینه‌سازی عملکرد و حافظه و پلتفرم‌های UI قابل استفاده مجدد است. در توسعه محصول از Claude Code و OpenAI Codex استفاده می‌کنم و مسئولیت کیفیت، امنیت و صحت کد نهایی با خودم است.',
      }[l],
      coreSkills: ['Angular', 'TypeScript', 'RxJS & Signals', 'Real-time', 'Performance'],
      portrait: { src: 'assets/portrait/omid-khosrojerdi-400.webp', alt: { en: 'Portrait of Omid Khosrojerdi', fa: 'تصویر امید خسروجردی' }[l], width: 400, height: 400 },
    },
    projectGroups: GROUPS.map((g) => ({ id: g.id, name: g.name[l] })),
    projects: PROJECTS.map((p) => ({
      id: p.id, group: p.group, organisation: p.org?.[l] ?? null, title: p.title[l], summary: p.summary[l], overview: p.overview[l],
      contribution: p.contribution?.[l] ?? null, technologies: p.technologies, outcomes: p.outcomes?.[l] ?? [], links: p.links ?? [],
      cover: null, gallery: [], isPreview: false,
    })),
    experience: EXPERIENCE.map((e) => ({
      id: e.id, role: e.role[l], organisation: e.org[l], period: e.period[l], summary: e.summary[l],
      responsibilities: e.responsibilities[l], achievements: e.achievements[l], technologies: e.technologies, isPreview: false,
    })),
    education: EDUCATION.map((e) => ({ id: e.id, degree: e.degree[l], school: e.school[l], period: e.period[l] })),
    skillCategories: SKILLS.map((c) => ({
      id: c.id, name: c.name[l], isPreview: false,
      skills: c.skills.map((s) => {
        const name = typeof s.name === 'string' ? s.name : s.name[l];
        return { id: s.id ?? slug(name), name, description: s.about?.[l] ?? null, usedIn: s.usedIn ?? [] };
      }),
    })),
    contacts: CONTACTS.map((c) => ({ id: c.id, label: c.label[l], value: c.value, href: c.href, note: c.note[l], isPreview: false })),
  };
}

export const PORTFOLIO_CONTENT: Record<Locale, PortfolioContent> = { en: build('en'), fa: build('fa') };
