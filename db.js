/* ============================================================================
   db.js — API Client Layer for رعايتك (Raayatak) Home Healthcare CRM
   Talks to api.php (PHP + MySQL) over fetch(). Kept the same exported names
   (PatientsAPI, NursesAPI, ShiftsAPI, MatchingEngine, FinancialsAPI,
   WhatsAppTemplates, constants, DBReady) so index.html needs no changes.
   ============================================================================ */

const API_BASE = './api.php';

async function apiRequest(params, options = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}?${query}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`استجابة غير صالحة من الخادم (HTTP ${res.status})`);
  }
  if (!res.ok) {
    throw new Error(data?.error || `فشل الطلب (HTTP ${res.status})`);
  }
  return data;
}

/* ----------------------------------------------------------------------
   ENUMS / CONSTANTS shared with the UI layer (identical to the original
   IndexedDB build so index.html keeps working unchanged)
   ---------------------------------------------------------------------- */
const PIPELINE_STAGES = [
  { key: 'new_lead', label: 'عميل جديد', icon: 'message-circle' },
  { key: 'assessment', label: 'التقييم الصحي', icon: 'stethoscope' },
  { key: 'quote_sent', label: 'تم إرسال العرض', icon: 'file-text' },
  { key: 'staff_assigned', label: 'تعيين الممرض', icon: 'user-check' },
  { key: 'active_shift', label: 'وردية نشطة', icon: 'activity' },
  { key: 'completed_billed', label: 'مكتملة / تمت الفوترة', icon: 'check-circle-2' }
];

const DIAGNOSIS_OPTIONS = [
  'رعاية العناية المركزة (ICU)',
  'قسطرة بولية',
  'عناية بالجروح',
  'رعاية كبار السن',
  'سكر',
  'ضغط دم',
  'تغذية أنبوبية',
  'علاج طبيعي',
  'ما بعد العمليات'
];

const SPECIAL_NEEDS_OPTIONS = ['صعوبة حركة', 'أكسجين', 'تفضيل ممرضة سيدة', 'تفضيل ممرض رجل'];

const ZONES = [
  'التجمع الخامس', 'مدينة نصر', 'المعادي', 'الشيخ زايد', '6 أكتوبر',
  'الدقي', 'المهندسين', 'مصر الجديدة', 'حلوان', 'الشروق'
];

const NURSE_QUALIFICATIONS = ['بكالوريوس تمريض', 'معهد تمريض', 'مساعد تمريض'];

const NURSE_SPECIALTIES = [
  'عناية مركزة (ICU)', 'رعاية كبار السن', 'قسطرة وريدية (IV/Cannula)',
  'علاج طبيعي', 'عناية بالجروح', 'رعاية ما بعد العمليات'
];

const SHIFT_TYPES = {
  visit: { label: 'زيارة / إجراء', defaultRate: 250 },
  shift_12h: { label: 'وردية 12 ساعة', defaultRate: 700 },
  shift_24h: { label: 'وردية مقيمة 24 ساعة', defaultRate: 1300 },
  subscription_weekly: { label: 'اشتراك أسبوعي', defaultRate: 4200 },
  subscription_monthly: { label: 'اشتراك شهري', defaultRate: 15000 }
};

const COMPANY_COMMISSION_RATE = 0.30;

/* ----------------------------------------------------------------------
   CRUD — PATIENTS
   ---------------------------------------------------------------------- */
const PatientsAPI = {
  all: () => apiRequest({ resource: 'patients' }),
  get: (id) => apiRequest({ resource: 'patients', id }),
  add: (patient) =>
    apiRequest({ resource: 'patients' }, { method: 'POST', body: JSON.stringify(patient) }),
  update: (id, changes) =>
    apiRequest({ resource: 'patients', id }, { method: 'PUT', body: JSON.stringify(changes) }),
  remove: (id) => apiRequest({ resource: 'patients', id }, { method: 'DELETE' }),
  setStage: (id, stage) =>
    apiRequest({ resource: 'patients', id }, { method: 'PUT', body: JSON.stringify({ status: stage }) }),
  search: (term) => apiRequest({ resource: 'patients', search: term || '' })
};

/* ----------------------------------------------------------------------
   CRUD — NURSES
   ---------------------------------------------------------------------- */
const NursesAPI = {
  all: () => apiRequest({ resource: 'nurses' }),
  get: (id) => apiRequest({ resource: 'nurses', id }),
  add: (nurse) =>
    apiRequest({ resource: 'nurses' }, { method: 'POST', body: JSON.stringify(nurse) }),
  update: (id, changes) =>
    apiRequest({ resource: 'nurses', id }, { method: 'PUT', body: JSON.stringify(changes) }),
  remove: (id) => apiRequest({ resource: 'nurses', id }, { method: 'DELETE' }),
  setStatus: (id, status) =>
    apiRequest({ resource: 'nurses', id }, { method: 'PUT', body: JSON.stringify({ status }) }),
  available: () => apiRequest({ resource: 'nurses', status: 'available' })
};

/* ----------------------------------------------------------------------
   MATCHING ENGINE — scoring now runs server-side in api.php; this just
   calls it and returns the ranked list in the same shape the UI expects.
   ---------------------------------------------------------------------- */
const MatchingEngine = {
  findMatches: (patient) => apiRequest({ resource: 'matching', patient_id: patient.id })
};

/* ----------------------------------------------------------------------
   CRUD — SHIFTS
   ---------------------------------------------------------------------- */
const ShiftsAPI = {
  all: () => apiRequest({ resource: 'shifts' }),
  get: (id) => apiRequest({ resource: 'shifts', id }),
  active: () => apiRequest({ resource: 'shifts', status: 'active' }),
  byPatient: (patientId) => apiRequest({ resource: 'shifts', patient_id: patientId }),
  byNurse: (nurseId) => apiRequest({ resource: 'shifts', nurse_id: nurseId }),

  create: (shift) =>
    apiRequest({ resource: 'shifts' }, { method: 'POST', body: JSON.stringify(shift) }),

  checkIn: (shiftId) =>
    apiRequest({ resource: 'shifts', action: 'checkin', id: shiftId }, { method: 'POST', body: '{}' }),

  checkOut: (shiftId, { clientRating, feedback } = {}) =>
    apiRequest(
      { resource: 'shifts', action: 'checkout', id: shiftId },
      { method: 'POST', body: JSON.stringify({ clientRating, feedback }) }
    ),

  update: (id, changes) =>
    apiRequest({ resource: 'shifts', id }, { method: 'PUT', body: JSON.stringify(changes) }),
  remove: (id) => apiRequest({ resource: 'shifts', id }, { method: 'DELETE' })
};

/* ----------------------------------------------------------------------
   PRICING CALCULATOR — hits the server so the commission rate always
   matches api.php's COMMISSION_RATE constant, with a client-side fallback
   in case the network call hasn't resolved yet (keeps the UI responsive).
   ---------------------------------------------------------------------- */
const PricingCalculator = {
  async quote(type, { units = 1, customRate = null } = {}) {
    try {
      return await apiRequest({
        resource: 'quote',
        type,
        units,
        customRate: customRate ?? ''
      });
    } catch {
      const base = customRate ?? SHIFT_TYPES[type]?.defaultRate ?? 0;
      const total = base * units;
      const companyCommission = Math.round(total * COMPANY_COMMISSION_RATE);
      const nursePayout = total - companyCommission;
      return { type, units, unitRate: base, total, companyCommission, nursePayout };
    }
  }
};

/* ----------------------------------------------------------------------
   FINANCIALS / DASHBOARD AGGREGATES
   ---------------------------------------------------------------------- */
const FinancialsAPI = {
  kpis: () => apiRequest({ resource: 'kpis' })
};

/* ----------------------------------------------------------------------
   WHATSAPP MESSAGE TEMPLATES (pure string formatting — stays client-side)
   ---------------------------------------------------------------------- */
const WhatsAppTemplates = {
  quote(patient, quote) {
    return (
      `مرحباً ${patient.name} 🌿\n` +
      `تحية طيبة من فريق رعايتك للرعاية الصحية المنزلية.\n\n` +
      `بناءً على الحالة الموضحة، عرض السعر كالتالي:\n` +
      `• الخدمة: ${SHIFT_TYPES[quote.type]?.label || quote.type}\n` +
      `• السعر: ${quote.total.toLocaleString('ar-EG')} جنيه\n\n` +
      `يشمل السعر متابعة طبية كاملة وفريق تمريض مؤهل.\n` +
      `في انتظار تأكيدكم لبدء الترتيب فوراً 🙏`
    );
  },
  bookingConfirmation(patient, shift, nurse) {
    const date = new Date(shift.startTime).toLocaleString('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
    return (
      `تم تأكيد الحجز ✅\n\n` +
      `عزيزي/عزيزتي ${patient.name}،\n` +
      `تم تعيين ${nurse.name} لمتابعة حالتكم.\n` +
      `📅 الموعد: ${date}\n` +
      `📍 العنوان: ${patient.address}\n\n` +
      `سيتواصل معكم الممرض قبل الموعد بساعة لتأكيد الوصول.\n` +
      `فريق رعايتك يتمنى لكم دوام الصحة 🌿`
    );
  },
  waLink(phone, message) {
    const cleaned = (phone || '').replace(/\D/g, '');
    const withCountry = cleaned.startsWith('20') ? cleaned : `20${cleaned.replace(/^0/, '')}`;
    return `https://wa.me/${withCountry}?text=${encodeURIComponent(message)}`;
  }
};

/* ----------------------------------------------------------------------
   INIT — resolves once the API is confirmed reachable. index.html awaits
   this exactly like it did with the old IndexedDB version.
   ---------------------------------------------------------------------- */
const DBReady = (async () => {
  await apiRequest({ resource: 'kpis' });
  return true;
})();
