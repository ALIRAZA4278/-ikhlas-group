// Single source of truth for public-site content.
// Fees, deadlines and test dates move to the `settings` table once Supabase is wired in.

export const IMG = (path: string) => `https://ikhlasedu.com${path}`;
// Real campus, event and faculty photos supplied by IKHLAS (Dec 2026), stored in public/images.
export const LOCAL = (path: string) => `/images${path}`;

export const site = {
  name: "IKHLAS Group of Colleges",
  shortName: "IKHLAS",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://ikhlasedu.com",
  tagline: "Bringing excellence to healthcare education",
  session: "2026–27",
  deadline: "To be announced", // TODO(settings): admission deadline
  address: {
    line1: "Plot No. B-41, Block 4-A, Gulshan-e-Iqbal",
    line2: "1st Street, Main Abul Hasan Isphahani Road, Karachi",
  },
  phone: "0345 9599914",
  phoneHref: "tel:+923459599914",
  admissionPhones: ["0313-2324388", "021-37120936"],
  whatsapp: "923459599914",
  email: "administration@ikhlasedu.com",
  admissionEmail: "admission@ikhlasedu.com",
  hours: "Mon–Fri, 8:00 AM – 4:00 PM",
  social: {
    facebook: "https://www.facebook.com/ikhlasgroupofcolleges/",
    instagram: "https://www.instagram.com/ikhlasgroupofcolleges/",
  },
  mapEmbed:
    "https://www.google.com/maps?q=Abul+Hasan+Isphahani+Road+Block+4-A+Gulshan-e-Iqbal+Karachi&output=embed",
  logo: IMG("/logo1.png"),
};

export const nav = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  {
    label: "Programs",
    href: "/programs",
    children: [
      { label: "Doctor of Physical Therapy", href: "/programs/dpt" },
      { label: "BS Nursing", href: "/programs/bs-nursing" },
    ],
  },
  { label: "Admissions", href: "/admissions" },
  { label: "Faculty", href: "/faculty" },
  { label: "Management", href: "/management" },
  { label: "Campus Life", href: "/campus-life" },
  { label: "Contact", href: "/contact" },
];

export const affiliations: { short: string; name: string; kind: "Affiliated" | "Recognized"; logo?: string }[] = [
  { short: "JSMU", name: "Jinnah Sindh Medical University", kind: "Affiliated", logo: LOCAL("/logos/jsmu.jpg") },
  { short: "LUMHS", name: "Liaquat University of Medical & Health Sciences", kind: "Affiliated", logo: LOCAL("/logos/lumhs.jpg") },
  { short: "PPTA", name: "Pakistan Physical Therapy Association", kind: "Affiliated" },
  { short: "HEC", name: "Higher Education Commission", kind: "Recognized", logo: LOCAL("/logos/hec.jpg") },
  { short: "PNC", name: "Pakistan Nursing Council", kind: "Recognized", logo: LOCAL("/logos/pnc.jpg") },
  { short: "PCP", name: "Pharmacy Council of Pakistan", kind: "Recognized" },
  { short: "STS", name: "Sindh Testing Service", kind: "Recognized" },
];

export type Course = { name: string; ch?: number };
export type Semester = { title: string; credits?: number; courses: Course[] };

export type Program = {
  slug: "dpt" | "bs-nursing";
  code: "DPT" | "BSN";
  name: string;
  short: string;
  institute: string;
  duration: string;
  semesters: number;
  creditHours: number;
  timing?: string;
  summary: string;
  overview: string[];
  facts: { label: string; value: string }[];
  breakdown: { label: string; value: string }[];
  eligibility: string[];
  documents: string[];
  clinical: string;
  careers: string[];
  curriculum: Semester[];
  hero: string;
  accent: string;
};

export const programs: Program[] = [
  {
    slug: "dpt",
    code: "DPT",
    name: "Doctor of Physical Therapy",
    short: "DPT",
    institute: "Karachi Institute of Physiotherapy & Rehabilitation Sciences (KIPRS)",
    duration: "5 years",
    semesters: 10,
    creditHours: 175,
    timing: "Morning program",
    summary:
      "A five-year professional doctorate that trains you to assess, treat and rehabilitate patients of every age — from sports injuries to stroke recovery.",
    overview: [
      "Physical therapy is one of the fastest-growing healthcare professions. Physical therapists plan and direct care for people living with disability caused by illness, injury or congenital conditions, working across neuromuscular, musculoskeletal, cardiopulmonary and integumentary systems.",
      "At KIPRS, established in 2019 under IKHLAS Education, you learn to assess and treat using physical methods, design and evaluate rehabilitation programs, educate patients and families, and work alongside physicians to set realistic recovery goals.",
    ],
    facts: [
      { label: "Duration", value: "5 years" },
      { label: "Semesters", value: "10" },
      { label: "Credit hours", value: "175" },
      { label: "Timing", value: "Morning" },
    ],
    breakdown: [
      { label: "Lecture", value: "124 CH" },
      { label: "Practical", value: "45 CH" },
      { label: "Research", value: "6 CH" },
    ],
    eligibility: [
      "HSSC Pre-Medical (or A-Level / equivalent) with at least 60% marks",
      "SSC / O-Level Science group (or equivalent) with at least 60% marks",
      "Result-awaited and overseas candidates may apply, subject to requirements",
    ],
    documents: [
      "Matric & Intermediate certificates and marksheets (attested)",
      "Board-verified F.Sc / HSSC marksheet",
      "CNIC / B-Form and father's / guardian's CNIC",
      "Domicile and character certificate",
      "Migration certificate (all boards except Interior Sindh)",
      "Recent passport-size photographs",
    ],
    clinical:
      "From semester five onward, six levels of Supervised Clinical Practice put you on hospital floors and rehab units, treating real patients under qualified physical therapists.",
    careers: [
      "Hospitals",
      "Rehabilitation centres",
      "Sports medicine clinics",
      "Private practice",
      "Community health centres",
      "Special schools",
      "Nursing homes",
      "Research & academia",
    ],
    curriculum: [
      { title: "Semester 1", credits: 18, courses: [{ name: "Anatomy I", ch: 3 }, { name: "Physiology I", ch: 3 }, { name: "Kinesiology I", ch: 3 }, { name: "Functional English", ch: 3 }, { name: "Natural Sciences", ch: 3 }, { name: "Arts & Humanities", ch: 2 }, { name: "Understanding of Holy Quran I / Medical Ethics I", ch: 1 }] },
      { title: "Semester 2", credits: 18, courses: [{ name: "Anatomy II", ch: 3 }, { name: "Physiology II", ch: 3 }, { name: "Kinesiology II", ch: 3 }, { name: "Expository Writing", ch: 3 }, { name: "Quantitative Reasoning I", ch: 3 }, { name: "Pakistan Studies", ch: 2 }, { name: "Understanding of Holy Quran II / Medical Ethics II", ch: 1 }] },
      { title: "Semester 3", credits: 17, courses: [{ name: "Technical Writing & Presentation Skills", ch: 3 }, { name: "Medical Physics", ch: 3 }, { name: "Anatomy III", ch: 3 }, { name: "Physiology III", ch: 3 }, { name: "Biomechanics & Ergonomics I", ch: 3 }, { name: "Biochemistry I", ch: 2 }] },
      { title: "Semester 4", credits: 16, courses: [{ name: "Anatomy IV (Neuroanatomy)", ch: 3 }, { name: "Biomechanics & Ergonomics II", ch: 3 }, { name: "Health & Wellness", ch: 2 }, { name: "Biochemistry II", ch: 3 }, { name: "Exercise Physiology", ch: 3 }, { name: "Molecular Biology & Genetics", ch: 2 }] },
      { title: "Semester 5", credits: 18, courses: [{ name: "Pathology & Microbiology I", ch: 2 }, { name: "Pharmacology & Therapeutics I", ch: 2 }, { name: "Physical Agents & Electrotherapy I", ch: 3 }, { name: "Therapeutic Exercises & Techniques", ch: 3 }, { name: "Biostatistics I", ch: 3 }, { name: "Behavioral Sciences (Psychology & Ethics)", ch: 2 }, { name: "Supervised Clinical Practice I", ch: 3 }] },
      { title: "Semester 6", credits: 17, courses: [{ name: "Pathology & Microbiology II", ch: 3 }, { name: "Pharmacology & Therapeutics II", ch: 2 }, { name: "Physical Agents & Electrotherapy II", ch: 3 }, { name: "Biostatistics II", ch: 3 }, { name: "Community Medicine & Rehabilitation", ch: 3 }, { name: "Supervised Clinical Practice II", ch: 3 }] },
      { title: "Semester 7", credits: 18, courses: [{ name: "Medicine I", ch: 3 }, { name: "Surgery I", ch: 3 }, { name: "Radiology & Diagnostic Imaging", ch: 3 }, { name: "Musculoskeletal Physical Therapy", ch: 3 }, { name: "Evidence-Based Practice", ch: 3 }, { name: "Supervised Clinical Practice III", ch: 3 }] },
      // TODO(client): semester 8 and 10 credit totals on the current site don't add up — confirm.
      { title: "Semester 8", courses: [{ name: "Medicine II", ch: 3 }, { name: "Surgery II", ch: 3 }, { name: "Neurological Physical Therapy", ch: 3 }, { name: "Scientific Inquiry & Research Methodology", ch: 3 }, { name: "Emergency Procedures & Primary Care", ch: 3 }, { name: "Supervised Clinical Practice IV", ch: 3 }] },
      { title: "Semester 9", credits: 18, courses: [{ name: "Cardiopulmonary Physical Therapy", ch: 3 }, { name: "Prosthetics & Orthotics", ch: 2 }, { name: "Clinical Decision Making & Differential Diagnosis", ch: 3 }, { name: "Manual Therapy", ch: 3 }, { name: "Professional Practice (Laws, Ethics & Administration)", ch: 2 }, { name: "Integumentary Physical Therapy", ch: 2 }, { name: "Supervised Clinical Practice V", ch: 3 }] },
      { title: "Semester 10", courses: [{ name: "Obstetrics & Gynaecological Physical Therapy" }, { name: "Paediatric Physical Therapy" }, { name: "Gerontology & Geriatric Physical Therapy" }, { name: "Sports Physical Therapy" }, { name: "Supervised Clinical Practice VI" }, { name: "Research Project" }] },
    ],
    hero: LOCAL("/campus/physio-lab-2.jpg"),
    accent: "from-teal-700 to-navy-900",
  },
  {
    slug: "bs-nursing",
    code: "BSN",
    name: "BS Nursing",
    short: "BSN",
    institute: "Ikhlas Institute of Nursing",
    duration: "4 years + 1-year internship",
    semesters: 8,
    creditHours: 135,
    summary:
      "A four-year generic BSN followed by a one-year clinical internship, preparing you for the Pakistan Nursing Council licensure exam and a career as a Registered Nurse.",
    overview: [
      "Nurses are the backbone of every hospital. Our BS Nursing program blends nursing science, clinical skills and compassionate patient care, with hands-on practice in skills labs and partner hospitals from the first year.",
      "After eight semesters and a mandatory one-year clinical internship, graduates are eligible to sit the Pakistan Nursing Council (PNC) licensure examination and practise as Registered Nurses.",
    ],
    facts: [
      { label: "Duration", value: "4 years" },
      { label: "Internship", value: "1 year" },
      { label: "Semesters", value: "8" },
      { label: "Credit hours", value: "135" },
    ],
    breakdown: [
      { label: "Lecture", value: "92.5 CH" },
      { label: "Practical", value: "28.5 CH" },
      { label: "Research", value: "14 CH" },
    ],
    eligibility: [
      "Matric (Science) with Physics, Chemistry and Biology",
      "HSSC Pre-Medical with at least 50% marks",
      "Age between 16 and 35 years",
      "Migration certificate if HSSC is from a board outside Karachi",
    ],
    documents: [
      "Board-verified Matric marksheet",
      "Board-verified HSSC (Pre-Medical) certificate",
      "Migration certificate (if applicable)",
      "CNIC / B-Form copy",
      "Recent passport-size photographs",
    ],
    clinical:
      "Clinical rotations run through every year — adult health, paediatrics, mental health, community health and critical care — capped by a full-year supervised internship.",
    careers: [
      "Registered Nurse (RN)",
      "Critical care & ICU",
      "Paediatric nursing",
      "Community & public health",
      "Nurse educator",
      "Nursing management",
      "Mental health nursing",
      "Overseas licensure pathways",
    ],
    curriculum: [
      { title: "Semester 1", credits: 16, courses: [{ name: "Fundamentals of Nursing I", ch: 4 }, { name: "Microbiology", ch: 3 }, { name: "Anatomy & Physiology I", ch: 3 }, { name: "Biochemistry for Nurses", ch: 3 }, { name: "English I", ch: 2 }, { name: "Computer Skills", ch: 1 }] },
      { title: "Semester 2", credits: 17, courses: [{ name: "Fundamentals of Nursing II", ch: 4 }, { name: "Anatomy & Physiology II", ch: 3 }, { name: "Community Health Nursing I", ch: 3 }, { name: "Applied Nutrition", ch: 1 }, { name: "English II", ch: 2 }, { name: "Islamiat", ch: 2 }, { name: "Pakistan Studies", ch: 2 }] },
      { title: "Semester 3", credits: 17, courses: [{ name: "Adult Health Nursing I", ch: 8 }, { name: "Pathophysiology I", ch: 2 }, { name: "Health Assessment I", ch: 2 }, { name: "Pharmacology I", ch: 2 }, { name: "Mathematics", ch: 1 }, { name: "English III", ch: 2 }] },
      { title: "Semester 4", credits: 20, courses: [{ name: "Adult Health Nursing II", ch: 8 }, { name: "Pathophysiology II", ch: 3 }, { name: "Health Assessment II", ch: 2 }, { name: "Developmental Psychology", ch: 2 }, { name: "Pharmacology II", ch: 2 }, { name: "English IV", ch: 2 }, { name: "Nursing Ethics", ch: 1 }] },
      { title: "Semester 5", credits: 18, courses: [{ name: "Paediatric Health Nursing", ch: 7 }, { name: "Community Health Nursing II", ch: 6 }, { name: "Teaching / Learning: Principles & Practices", ch: 3 }, { name: "English V", ch: 2 }] },
      { title: "Semester 6", credits: 18, courses: [{ name: "Mental Health Nursing", ch: 6 }, { name: "Introduction to Biostatistics", ch: 3 }, { name: "Behavioural Psychology", ch: 3 }, { name: "Epidemiology", ch: 2 }, { name: "English VI", ch: 2 }, { name: "Culture, Health & Society", ch: 2 }] },
      { title: "Semester 7", credits: 17, courses: [{ name: "Critical Care Nursing", ch: 7 }, { name: "Introduction to Nursing Theories", ch: 2 }, { name: "Leadership & Management in Nursing", ch: 3 }, { name: "Nursing Research", ch: 3 }, { name: "English VII", ch: 2 }] },
      { title: "Semester 8", credits: 12, courses: [{ name: "Community Health Nursing III", ch: 5 }, { name: "Nursing Seminar / Role Transition", ch: 2 }, { name: "Clinical Practicum", ch: 5 }] },
    ],
    hero: LOCAL("/campus/skills-lab.jpg"),
    accent: "from-navy-800 to-teal-700",
  },
];

export const getProgram = (slug: string) => programs.find((p) => p.slug === slug);

export const admissionSteps = [
  { title: "Sign up", text: "Create your applicant account in under a minute." },
  { title: "Complete your form", text: "Fill six short sections at your own pace — progress saves automatically." },
  { title: "Pay the test fee", text: "Download your voucher and pay at the bank or by online transfer." },
  { title: "Upload your receipt", text: "Add a photo or screenshot of the receipt in your portal." },
  { title: "Get confirmation", text: "We verify, then email your test details and admission confirmation." },
];

export const coreValues = [
  { title: "Compassion", text: "Patient-centred care that respects the dignity of every person." },
  { title: "Excellence", text: "High standards and continuous improvement in class and clinic." },
  { title: "Integrity", text: "Honesty, accountability and the highest ethical standards." },
  { title: "Lifelong Learning", text: "Staying curious and adaptable in a field that never stands still." },
  { title: "Service", text: "Commitment to patients, colleagues and the wider community." },
  { title: "Innovation", text: "Creative thinking and a culture of research that moves care forward." },
  { title: "Collaboration", text: "Partnerships with hospitals, industry and community to learn and serve." },
];

export const labs = [
  { name: "Anatomy Lab", img: LOCAL("/campus/anatomy-lab.jpg") },
  { name: "Physiology Lab", img: LOCAL("/campus/physiology-lab.jpg") },
  { name: "Kinesiology Lab", img: LOCAL("/campus/physio-lab.jpg") },
  { name: "Medical Physics Lab", img: LOCAL("/campus/medical-physics-lab.jpg") },
  { name: "Science Lab", img: LOCAL("/campus/science-lab.jpg") },
  { name: "Computer Lab", img: LOCAL("/campus/computer-lab.jpg") },
  { name: "Central Library", img: LOCAL("/campus/library.jpg") },
  { name: "Classrooms", img: LOCAL("/campus/classroom.jpg") },
];

// Campus gallery (Campus Life page)
export const campusGallery = [
  { img: LOCAL("/campus/building.jpg"), alt: "IKHLAS campus entrance, Gulshan-e-Iqbal" },
  { img: LOCAL("/campus/admission-office.jpg"), alt: "Admission office" },
  { img: LOCAL("/campus/anatomy-lab-2.jpg"), alt: "Anatomy lab models" },
  { img: LOCAL("/campus/physio-lab-2.jpg"), alt: "Physiotherapy treatment area" },
  { img: LOCAL("/campus/library-2.jpg"), alt: "Central library" },
  { img: LOCAL("/campus/lecture-hall.jpg"), alt: "Lecture hall" },
  { img: LOCAL("/campus/skills-lab.jpg"), alt: "Clinical skills area" },
  { img: LOCAL("/campus/conference-room.jpg"), alt: "Conference room" },
  { img: LOCAL("/campus/kiprs-sign.jpg"), alt: "Karachi Institute of Physiotherapy & Rehabilitation Sciences" },
  { img: LOCAL("/campus/corridor.jpg"), alt: "Campus corridor" },
];

// Event gallery (Campus Life page)
export const eventGallery = [
  { img: LOCAL("/events/graduation-2.jpg"), alt: "Graduate receiving a degree" },
  { img: LOCAL("/events/graduation-3.jpg"), alt: "Graduates in gowns", tall: true },
  { img: LOCAL("/events/sports-day-2.jpg"), alt: "Students at Sports Day" },
  { img: LOCAL("/events/earth-day-2.jpg"), alt: "Earth Day walk" },
  { img: LOCAL("/events/awards-2.jpg"), alt: "Award presentation" },
  { img: LOCAL("/events/seminar-2.jpg"), alt: "Guests honoured at a seminar" },
  { img: LOCAL("/events/student-dinner.jpg"), alt: "Students at a formal dinner" },
  { img: LOCAL("/events/kiprs-lunch.jpg"), alt: "KIPRS faculty and students at lunch" },
];

export const facilities = [
  "Anatomy Lab",
  "Physiology Lab",
  "Kinesiology Lab",
  "Medical Physics Lab",
  "Nursing Skills Lab",
  "Science Lab",
  "Gymnasium",
  "Computer Lab",
  "Central Library",
  "Cafeteria",
];

export const events = [
  { title: "Graduation Ceremony", tag: "Academics", img: LOCAL("/events/graduation.jpg") },
  { title: "Sports Day", tag: "Campus", img: LOCAL("/events/sports-day.jpg") },
  { title: "Earth Day Walk", tag: "Community", img: LOCAL("/events/earth-day.jpg") },
  { title: "Student Awards Ceremony", tag: "Campus", img: LOCAL("/events/awards.jpg") },
  { title: "Seminar & Guest Speakers", tag: "Academics", img: LOCAL("/events/seminar.jpg") },
  { title: "Independence Day Celebration", tag: "Campus", img: IMG("/independence1.jfif") },
  { title: "Visit to Edhi Shelter Home", tag: "Community", img: IMG("/Edhi_Shelter_Home_1.jpg") },
  { title: "Nurses Day Celebrations", tag: "Nursing", img: IMG("/Nurses_Day_Celebrations_1.jpg") },
  { title: "Staff & Student Picnic, Sandspit 2024", tag: "Campus", img: IMG("/picinic1.jfif") },
  { title: "Annual KIPRS Lunch", tag: "Campus", img: IMG("/lunch1.jfif") },
  { title: "Faculty Development: Learning Outcomes & Bloom's Taxonomy", tag: "Academics", img: IMG("/facultydev4.jfif") },
  { title: "Plantation Day", tag: "Community", img: IMG("/plant1.jfif") },
  { title: "Workshop by Dr Fahad Farooq Lasi", tag: "Academics", img: IMG("/las1.jfif") },
];

export type Person = {
  name: string;
  role: string;
  qualification?: string;
  dept?: string;
  type?: "Permanent" | "Visiting";
  img?: string;
};

export const faculty: Person[] = [
  { name: "Rizwan Ur Rasheed", role: "Deputy CEO / Executive Director", qualification: "PhD Scholar, MS Computer Science, MIBM, BS Statistics", dept: "KIPRS", type: "Permanent", img: IMG("/Mr-Rizwan-ur-Rasheed.png") },
  { name: "Dr Atif Mehmood", role: "Executive Director / Associate Professor", qualification: "MBBS, M.Phil (Physiology), MBA (MHM), CHPE, PhD, PGD Applied Psychology, PGD Biomedical Ethics", dept: "KIPRS", type: "Permanent", img: IMG("/Dr-Atif-Mehmood.png") },
  { name: "Dr Kaneez Fatima", role: "Principal / Assistant Professor", qualification: "DPT (LUMHS), MScPT", dept: "KIPRS", type: "Permanent", img: IMG("/dr-kaneez.jpg") },
  { name: "Dr Naveed Ahsan", role: "Professor", qualification: "MBBS, M.Phil (Biochemistry), CHPE", dept: "KIPRS", type: "Permanent", img: IMG("/Dr-Naveed-Ahsan.jpeg") },
  { name: "Sahil Khan", role: "Senior Lecturer", type: "Permanent", img: LOCAL("/faculty/sahil-khan.jpg") },
  { name: "Dr Shiza Fatima", role: "Lecturer", qualification: "MBBS (JSMU)", dept: "KIPRS", type: "Permanent", img: LOCAL("/faculty/shiza-fatima.jpg") },
  { name: "Dr Zoha Khan", role: "Lecturer", qualification: "DPT (UCPT), M.Phil-PT", dept: "KIPRS", type: "Permanent", img: LOCAL("/faculty/zoha.jpg") },
  { name: "Dr Syed Shayan Haider", role: "Lecturer", type: "Permanent", img: LOCAL("/faculty/syed-shayan-haider.jpg") },
  { name: "Dr Nadia Zahid", role: "Lecturer", type: "Permanent", img: LOCAL("/faculty/nadia-zahid.jpg") },
  { name: "Dr Maheen Saleem", role: "Faculty", type: "Permanent", img: LOCAL("/faculty/maheen-saleem.jpg") },
  { name: "Israr Ahmed", role: "Clinical Instructor", type: "Permanent", img: LOCAL("/faculty/israr-ahmed.jpg") },
  { name: "Dr Rida Noor", role: "Demonstrator", qualification: "DPT (DUHS)", dept: "KIPRS", type: "Permanent", img: IMG("/Mrs-Rida-Noor.jpeg") },
  { name: "Dr Kinza Afzal", role: "Demonstrator", qualification: "DPT (Dewan)", dept: "KIPRS", type: "Permanent", img: LOCAL("/faculty/kinza-afzal.jpg") },
  { name: "Dr Bisma Faheem", role: "Demonstrator", qualification: "DPT (DUHS)", dept: "KIPRS", type: "Permanent", img: IMG("/dr-bisma.jpg") },
  { name: "Dr Sobia", role: "Visiting Lecturer", qualification: "BDS, CHPE, MSPH", dept: "KIPRS", type: "Visiting", img: IMG("/Dr-Sobia-Nasir.webp") },
  { name: "Hafiz Kafeel Azam", role: "Visiting Lecturer", qualification: "BS Islamic History, MS Islamic Studies", dept: "KIPRS", type: "Visiting", img: IMG("/Hafiz-Kafeel-Azam.webp") },
  { name: "Mr Bilal", role: "Visiting Lecturer", qualification: "B.Com, Computers & IT", dept: "KIPRS", type: "Visiting", img: IMG("/Mr-Bilal-Ahmed.png") },
  { name: "Ms Sadaf Shahid", role: "Visiting Lecturer", qualification: "MA English", dept: "KIPRS", type: "Visiting", img: IMG("/Sadaf-Shahid.webp") },
  { name: "Saba Quaiser", role: "Visiting Lecturer", qualification: "PhD, M.Phil, M.Sc, B.Sc", dept: "KIPRS", type: "Visiting" },
  { name: "Mr Mehtab Ali", role: "Visiting Lecturer", qualification: "M.Phil, Pharm-D", dept: "KIPRS", type: "Visiting", img: IMG("/Mehtab-Ali.webp") },
];

export const board: Person[] = [
  { name: "Dr Ghulam Mustafa Butt", role: "Chairman", img: LOCAL("/faculty/ghulam-mustafa-butt.jpg") },
  { name: "Mrs Madiha Aamir", role: "CEO & Director Campus", img: LOCAL("/faculty/madiha-amir.jpg") },
  { name: "Altaf Hussain Butt", role: "Director Coordination", img: IMG("/Altaf-Hussain-Butt-Director-Coordiation.png") },
  { name: "Mr Rizwan Ur Rasheed", role: "Director", img: IMG("/Mr-Rizwan-ur-Rasheed.png") },
  { name: "Mr Aamir Shakoor", role: "Director", img: IMG("/Mr-Amir-Shakoor.png") },
  { name: "Dr Atif Mehmood", role: "Director", img: IMG("/Dr-Atif-Mehmood.png") },
  { name: "Mr Bilal Ahmed", role: "Director", img: IMG("/Mr-Bilal-Ahmed.png") },
  { name: "Dr Faiz-ur-Rehman Burki", role: "Director", img: IMG("/Dr-Faizan-ur-Rehman-Burki1.png") },
];

export const management: Person[] = [
  { name: "Mrs Madiha Aamir", role: "CEO", img: LOCAL("/faculty/madiha-amir.jpg") },
  { name: "Iftakhar Ahmed", role: "Deputy CEO; Director & Principal, Ikhlas Institute of Nursing", img: LOCAL("/faculty/iftakhar-ahmed.jpg") },
  { name: "Dr Faiz-ur-Rehman Burki", role: "Director & Principal Secretary to the Chairman", img: IMG("/Dr-Faizan-ur-Rehman-Burki1.png") },
  { name: "Mr Bilal Ahmed", role: "Director, Ikhlas Education (Pvt) Ltd", img: IMG("/Mr-Bilal-Ahmed.png") },
  { name: "Muhammad Imran", role: "Senior Finance Manager", img: IMG("/Muhammad-Imran.png") },
  { name: "Mubashir Nazeer", role: "Deputy Administrator", img: IMG("/Mubashir-Nazeer.png") },
  { name: "Faiza Shams", role: "Receptionist", img: IMG("/Faiza-Shams.png") },
];

export const faqs = [
  { q: "Which programs are open for admission?", a: "Admissions are open for the Doctor of Physical Therapy (DPT, 5 years) and BS Nursing (4 years + 1-year internship) for Session 2026–27." },
  { q: "What is the minimum eligibility?", a: "DPT requires at least 60% in HSSC Pre-Medical or equivalent. BS Nursing requires Matric Science and HSSC Pre-Medical with at least 50%, and applicants must be 16 to 35 years old." },
  { q: "How do I apply?", a: "Click Apply Now and sign up with your name, mobile and email. You'll receive an email to open your admission portal, where you complete the form, upload documents and pay the test fee." },
  { q: "Can I save my form and finish it later?", a: "Yes. Your portal saves every field automatically, so you can log out and continue from where you left off at any time before the deadline." },
  { q: "How do I pay the fee?", a: "After submitting your form, download the fee voucher from the portal, pay at the bank or by online transfer, and upload a photo or screenshot of the receipt." },
  { q: "Are the programs recognised?", a: "Our programs are affiliated with JSMU, LUMHS and PPTA, and recognised by HEC, the Pakistan Nursing Council, the Pharmacy Council of Pakistan and STS." },
  { q: "Can I apply if my Intermediate result is awaited?", a: "Yes. Mark your result as awaited in the portal. Your admission remains provisional until your result and documents are verified." },
  { q: "Are scholarships available?", a: "Need-based scholarships are offered at the institution's discretion according to its approved criteria. Ask our admission office for details." },
];

export const howHeardOptions = [
  "Instagram",
  "Facebook",
  "TikTok",
  "Google search",
  "Website",
  "Friends / Family",
  "Current student",
  "School / college visit",
  "Education expo",
  "Banner / Billboard",
  "Other",
];
