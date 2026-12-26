// ===== 1) البيانات والإعدادات (عدّلها من هنا) =====
const settings = {
  workStart: "08:00",
  workEnd: "15:00",
  breakStart: "11:00",
  breakEnd: "12:00",
  slotMinutes: 20
};

const courses = [
  { id: "MIS231", name: "برمجة صفحات الويب", lecturerIds: [1, 2] },
  { id: "MIS232", name: "قواعد البيانات", lecturerIds: [2, 3] },
  { id: "MIS331", name: "تحليل وتصميم النظم", lecturerIds: [1, 3] }
];

const lecturers = [
  { id: 1, name: "د. أحمد علي", days: ["2027-01-10", "2027-01-11"] },
  { id: 2, name: "د. سارة محمود", days: ["2027-01-12", "2027-01-13"] },
  { id: 3, name: "د. محمد حسن", days: ["2027-01-11", "2027-01-14"] }
];

const STORAGE_KEY = "bookings";
const stepNames = ["المساق", "المحاضر", "اليوم", "الموعد"];
const fields = ["name", "studentId", "email", "project"];

// ===== 2) حالة التطبيق: المرحلة الحالية واختيارات الطالب =====
const state = { step: 0, course: null, lecturer: null, day: null, slot: null };

const $ = (id) => document.getElementById(id);

function createButton(text, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

// ===== 3) التخزين المحلي =====
function loadBookings() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    return [];
  }
}

function saveBookings(bookings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}

// فترة محجوزة إذا تقاطعت مع حجز لنفس المحاضر في نفس اليوم
function isBooked(slot) {
  return loadBookings().some((b) =>
    b.lecturerId === state.lecturer.id &&
    b.day === state.day &&
    slot.start < b.end && b.start < slot.end
  );
}

// ===== 4) توليد الفترات =====
function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(total) {
  const hours = String(Math.floor(total / 60)).padStart(2, "0");
  const minutes = String(total % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function generateSlots() {
  const slots = [];
  const end = toMinutes(settings.workEnd);
  const breakStart = toMinutes(settings.breakStart);
  const breakEnd = toMinutes(settings.breakEnd);
  let time = toMinutes(settings.workStart);

  while (time + settings.slotMinutes <= end) {
    const next = time + settings.slotMinutes;
    // إذا الفترة تتقاطع مع الاستراحة نقفز إلى نهايتها
    if (time < breakEnd && next > breakStart) {
      slots.push({ isBreak: true });
      time = breakEnd;
    } else {
      slots.push({ start: toTime(time), end: toTime(next) });
      time = next;
    }
  }
  return slots;
}

// ===== 5) العرض =====
function formatDay(day) {
  return new Date(day + "T00:00").toLocaleDateString("ar-EG", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });
}

function showMessage(text, type) {
  $("message").textContent = text;
  $("message").className = type || "";
  $("message").hidden = !text;
}

function goTo(step) {
  state.step = step;
  state.slot = null;
  $("form").reset();
  clearErrors();
  showMessage("");
  render();
}

function clearErrors() {
  fields.forEach((id) => {
    $(id + "Error").textContent = "";
    $(id).classList.remove("invalid");
  });
}

function renderSteps() {
  $("steps").replaceChildren(...stepNames.map((name, i) => {
    const li = document.createElement("li");
    const button = createButton(`${i + 1}. ${name}`, () => goTo(i));
    button.disabled = i >= state.step; // الرجوع فقط للمراحل السابقة
    if (i === state.step) button.className = "active";
    li.appendChild(button);
    return li;
  }));
}

function renderOptions() {
  let items = [];

  if (state.step === 0) {
    items = courses.map((course) =>
      createButton(`${course.id} - ${course.name}`, () => {
        state.course = course;
        goTo(1);
      }));
  } else if (state.step === 1) {
    items = lecturers
      .filter((l) => state.course.lecturerIds.includes(l.id))
      .map((lecturer) => createButton(lecturer.name, () => {
        state.lecturer = lecturer;
        goTo(2);
      }));
  } else if (state.step === 2) {
    items = state.lecturer.days.map((day) =>
      createButton(formatDay(day), () => {
        state.day = day;
        goTo(3);
      }));
  }

  $("options").replaceChildren(...items);
}

function renderSlots() {
  const elements = generateSlots().map((slot) => {
    if (slot.isBreak) {
      const div = document.createElement("div");
      div.className = "break";
      div.textContent = `استراحة من ${settings.breakStart} إلى ${settings.breakEnd}`;
      return div;
    }

    const booked = isBooked(slot);
    const button = createButton("", () => selectSlot(slot));
    const time = document.createElement("bdi");
    time.dir = "ltr";
    time.textContent = `${slot.start} - ${slot.end}`;
    button.append(time, booked ? " محجوز" : " متاح");
    button.disabled = booked;
    button.className = booked ? "booked" : "free";
    if (state.slot && state.slot.start === slot.start) button.className = "selected";
    return button;
  });

  $("slots").replaceChildren(...elements);
}

function selectSlot(slot) {
  state.slot = slot;
  showMessage("");
  render();
  $("name").focus();
}

function render() {
  const titles = ["اختر المساق", "اختر المحاضر", "اختر يوم المناقشة", "اختر الفترة"];
  const choices = [
    state.course && state.course.name,
    state.lecturer && state.lecturer.name,
    state.day && formatDay(state.day)
  ];

  // إذا حُجزت الفترة المختارة من تبويب آخر نلغي اختيارها
  if (state.step === 3 && state.slot && isBooked(state.slot)) state.slot = null;

  $("title").textContent = titles[state.step];
  $("subtitle").textContent = choices.slice(0, state.step).join(" | ");
  $("back").hidden = state.step === 0;
  $("options").hidden = state.step === 3;
  $("booking").hidden = state.step !== 3;
  $("form").hidden = !state.slot;
  $("hint").hidden = Boolean(state.slot);
  if (state.slot) $("chosen").textContent = `الموعد المختار: من ${state.slot.start} إلى ${state.slot.end}`;

  renderSteps();
  renderOptions();
  if (state.step === 3) renderSlots();
}

// ===== 6) التحقق من المدخلات =====
function getError(id, value) {
  const input = $(id);
  if (value === "") return "هذا الحقل إلزامي";

  if (id === "name") {
    if (value.length < 3 || value.length > 100) return "الاسم من 3 إلى 100 حرف";
    if (!/^[A-Za-z\u0621-\u065F ]+$/.test(value)) return "الاسم أحرف عربية أو إنجليزية فقط";
  }
  if (id === "studentId" && !/^[0-9]{10}$/.test(value)) {
    return "الرقم الجامعي 10 أرقام فقط";
  }
  if (id === "email") {
    if (value.length > 100 || input.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return "البريد الإلكتروني غير صحيح";
    }
  }
  if (id === "project" && (value.length < 5 || value.length > 100)) {
    return "العنوان من 5 إلى 100 حرف";
  }
  return "";
}

// يرجّع البيانات إذا كانت صحيحة، أو null إذا فيها خطأ
function validateForm() {
  const data = {};
  let valid = true;

  fields.forEach((id) => {
    let value = $(id).value.trim();
    // الرقم الجامعي لا يقبل أي مسافات حتى في الأطراف
    if (id === "studentId") value = $(id).value;
    if (id === "name") value = value.replace(/\s+/g, " ");
    $(id).value = value;

    const error = getError(id, value);
    $(id + "Error").textContent = error;
    $(id).classList.toggle("invalid", error !== "");
    if (error) valid = false;
    data[id] = value;
  });

  return valid ? data : null;
}

// ===== 7) تأكيد الحجز =====
function handleSubmit(event) {
  event.preventDefault(); // منع إعادة تحميل الصفحة
  if (!state.slot) return;

  const data = validateForm();
  if (!data) {
    showMessage("صحّح الأخطاء ثم حاول مرة أخرى.", "error");
    return;
  }

  // فحص أخير قبل الحفظ لمنع الحجز المكرر
  if (isBooked(state.slot)) {
    state.slot = null;
    render();
    showMessage("هذه الفترة حُجزت، اختر فترة أخرى.", "error");
    return;
  }

  const booking = {
    ...data,
    courseId: state.course.id,
    lecturerId: state.lecturer.id,
    day: state.day,
    start: state.slot.start,
    end: state.slot.end
  };

  try {
    saveBookings([...loadBookings(), booking]);
  } catch (error) {
    showMessage("تعذر حفظ الحجز في المتصفح.", "error");
    return;
  }

  $("form").reset();
  state.slot = null;
  render();
  showMessage(`تم الحجز بنجاح: ${formatDay(booking.day)} من ${booking.start} إلى ${booking.end}`, "success");
  $("message").scrollIntoView({ block: "nearest" });
}

// ===== 8) ربط الأحداث وتشغيل التطبيق =====
$("form").addEventListener("submit", handleSubmit);
$("back").addEventListener("click", () => goTo(state.step - 1));
// تحديث الفترات إذا تم الحجز من تبويب آخر
window.addEventListener("storage", render);
render();
