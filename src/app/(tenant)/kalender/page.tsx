import { redirect } from 'next/navigation';

/** Kalender sudah menjadi tab di menu Booking; tautan lama tetap berfungsi. */
export default function Page() {
  redirect('/booking?tab=kalender');
}
