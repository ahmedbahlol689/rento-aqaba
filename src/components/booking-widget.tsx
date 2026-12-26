"use client";
import { useEffect, useMemo, useState } from "react";
import { differenceInCalendarDays, format } from "date-fns";
import { ar } from "date-fns/locale";
import { CalendarDays, Check, ShieldCheck, X } from "lucide-react";
import type { Listing } from "@/lib/data";
import { formatJod } from "@/lib/data";
import { calculateRentalFees } from "@/lib/pricing";
import { apiFetch } from "@/lib/client-api";

type Availability = "checking" | "available" | "unavailable";
const dateString = (date: Date) => format(date, "yyyy-MM-dd");
const nextDay = (value: string) => {
  const date = new Date(value + "T12:00:00");
  date.setDate(date.getDate() + 1);
  return dateString(date);
};

export function BookingWidget({ item }: { item: Listing }) {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const dayAfterTomorrow = new Date(tomorrow);
  dayAfterTomorrow.setDate(tomorrow.getDate() + 1);
  const [start, setStart] = useState(dateString(tomorrow));
  const [end, setEnd] = useState(dateString(dayAfterTomorrow));
  const [agreed, setAgreed] = useState(false);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [locationReview, setLocationReview] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [availability, setAvailability] = useState<Availability>("checking");
  const days = Math.max(1, differenceInCalendarDays(new Date(end + "T12:00:00"), new Date(start + "T12:00:00")));
  const costs = calculateRentalFees(item.price, days, item.deposit, item.weeklyPrice);
  const dateLabel = useMemo(() => {
    try {
      return format(new Date(start + "T12:00:00"), "d MMM", { locale: ar }) + " – " + format(new Date(end + "T12:00:00"), "d MMM", { locale: ar });
    } catch {
      return "اختر التواريخ";
    }
  }, [start, end]);

  useEffect(() => {
    const controller = new AbortController();
    setAvailability("checking");
    fetch("/api/items/" + encodeURIComponent(item.slug) + "/availability?startDate=" + start + "&endDate=" + end, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        setAvailability(response.ok && result.available ? "available" : "unavailable");
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability("unavailable");
      });
    return () => controller.abort();
  }, [item.slug, start, end]);

  function changeStart(value: string) {
    setStart(value);
    if (value >= end) setEnd(nextDay(value));
  }

  async function submitBooking() {
    setSending(true);
    setError("");
    try {
      const location = await new Promise<{ latitude: number; longitude: number; accuracy: number }>((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error("متصفحك لا يتيح تحديد الموقع."));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy }),
          (reason) => reject(new Error(reason.code === 1 ? "اسمح باستخدام الموقع لإرسال طلب الحجز." : "تعذّر تحديد موقعك بدقة.")),
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
        );
      });
      const response = await apiFetch("/api/bookings", {
        method: "POST",
        body: JSON.stringify({ itemSlug: item.slug, startDate: start, endDate: end, agreementAccepted: true, location }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذّر إرسال الطلب");
      setLocationReview(result.booking?.locationReviewStatus === "PENDING");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إرسال الطلب");
    } finally {
      setSending(false);
    }
  }

  return <>
    <aside className="booking-card">
      <div className="booking-price">{formatJod(item.price)} <small>/ يوم</small></div>
      <p>عمولة المؤجر لا تُضاف إلى فاتورتك</p>
      <div className="identity-note"><ShieldCheck size={14} /><span>يلزم توثيق الهوية وتأكيد وجودك داخل الأردن.</span></div>
      <div className="date-inputs">
        <div className="date-input"><label htmlFor="start-date">تاريخ الاستلام</label><input id="start-date" type="date" value={start} min={dateString(tomorrow)} onChange={(event) => changeStart(event.target.value)} /></div>
        <div className="date-input"><label htmlFor="end-date">تاريخ الإعادة</label><input id="end-date" type="date" value={end} min={nextDay(start)} onChange={(event) => setEnd(event.target.value)} /></div>
      </div>
      <p className="availability-note">{availability === "checking" ? "جارٍ التحقق من التواريخ…" : availability === "available" ? "التواريخ متاحة مبدئياً" : "هذه الفترة غير متاحة أو تعذّر فحصها"}</p>
      <button className="primary-button" disabled={availability !== "available"} onClick={() => { setSent(false); setOpen(true); }}><CalendarDays size={16} /> أرسل طلب الحجز</button>
      <div className="price-breakdown">
        <div className="price-row"><span>أجرة {days} أيام</span><span>{formatJod(costs.itemFee)}</span></div>
        <div className="price-row"><span>عمولة رنتو (٣٪ تُخصم من مستحقات المؤجر)</span><span>{formatJod(costs.serviceFee)}</span></div>
        <div className="price-row"><span>تأمين مسترد</span><span>{formatJod(item.deposit)}</span></div>
        <div className="price-row total"><span>الإجمالي المبدئي</span><span>{formatJod(costs.totalPrice)}</span></div>
      </div>
      <div className="price-note">تظهر أجرة الإيجار والتأمين منفصلين. عمولة رنتو ٣٪ تخصم من مستحقات المؤجر بعد إكمال الإيجار.</div>
    </aside>
    {open && <div className="agreement-overlay" role="dialog" aria-modal="true" aria-labelledby="agreement-title">
      <div className="agreement-modal">
        <div className="modal-head"><h2 id="agreement-title">{sent ? "تم إرسال طلبك" : "اتفاقية الاستئجار"}</h2><button className="modal-close" onClick={() => setOpen(false)} aria-label="إغلاق"><X size={17} /></button></div>
        {sent ? <div className="success-state"><span className="success-icon"><Check size={27} /></span><h3>{locationReview ? "طلبك بانتظار مراجعة الموقع" : "طلبك وصل للمالك!"}</h3><p>{locationReview ? "ظهرت إشارة شبكة تحتاج مراجعة فريق رنتو. لن يستطيع المالك قبول الطلب حتى إكمال المراجعة." : "سنخبرك فور موافقة " + item.owner + " على حجزك للفترة " + dateLabel + ". ستتمكن من الدفع بعد الموافقة."}</p><button className="primary-button" onClick={() => setOpen(false)}>حسناً</button></div> : <>
          <p>راجع تفاصيل الحجز واتفق مع المالك على الشروط قبل إرسال الطلب.</p>
          <div className="agreement-terms"><strong>ملخص الاتفاق</strong><br />الغرض: {item.title}<br />المالك: {item.owner}<br />مدة الاستئجار: {days} أيام ({dateLabel})<br />قيمة الاستئجار: {formatJod(costs.itemFee)}<br />عمولة رنتو (تُخصم من مستحقات المؤجر): {formatJod(costs.serviceFee)}<br />تأمين مسترد: {formatJod(item.deposit)}<br /><br />أتعهد بإعادة الغرض في الوقت والمكان المتفق عليهما وبالحالة التي استلمته بها. يحق للمالك المطالبة بقيمة الأضرار الفعلية بعد توثيقها. يتم دفع قيمة الحجز بعد موافقة المالك، ويعاد مبلغ التأمين بعد الفحص.<br /><br /><strong>الإلغاء:</strong> إلغاء مجاني حتى ٢٤ ساعة قبل الاستلام. بعد ذلك تُطبّق رسوم إلغاء قدرها ٥٠٪ من أجرة الإيجار، مع رد التأمين كاملاً ما لم يوجد ضرر موثّق.</div>
          <label className="agreement-check"><input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} /> أوافق على شروط الاستئجار وسياسة رنتو، وأؤكد أن معلوماتي صحيحة.</label>
          <button className="primary-button" disabled={!agreed || sending} style={!agreed || sending ? { opacity: 0.48, cursor: "not-allowed" } : {}} onClick={submitBooking}>{sending ? "جارٍ الإرسال…" : "أوافق وأرسل طلب الحجز"}</button>
          {error && <p className="booking-error">{error}</p>}
        </>}
      </div>
    </div>}
  </>;
}
