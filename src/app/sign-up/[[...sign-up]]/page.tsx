import { SignUp } from '@clerk/nextjs';
import { AgreementNote } from '@/components/legal';
export default function Page() {
  return <div className="flex flex-col items-center gap-4 py-8"><SignUp /><AgreementNote /></div>;
}
