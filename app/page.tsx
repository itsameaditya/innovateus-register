import RegisterForm from './register-form';
import { getSeries } from '@/lib/series';

export default async function RegisterPage() {
  // Fetched on the server so the checkboxes are present in the initial HTML
  // rather than appearing after a client-side round trip.
  const series = await getSeries();

  return (
    <>
      <div className="intro">
        <p className="eyebrow">Free for public professionals</p>
        <h1>Register for InnovateUS workshops</h1>
        <p className="lede">
          Build practical AI and innovation skills with free online courses,
          workshops and coaching designed for people working in and with
          government. Pick your series below and we&rsquo;ll send the joining
          details.
        </p>
      </div>
      <RegisterForm series={series} />
    </>
  );
}
