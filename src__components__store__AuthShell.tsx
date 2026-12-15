import Image from "next/image";

export function AuthShell({ title, intro, children, footer }: { title: string; intro: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="container-x grid items-center gap-10 py-10 md:grid-cols-2 md:py-16">
      <div className="relative hidden aspect-[4/5] overflow-hidden md:block arch">
        <Image src="/images/editorial/honey-gaze.jpg" alt="" fill sizes="40vw" className="object-cover" priority quality={70} />
      </div>
      <div className="mx-auto w-full max-w-md">
        <h1 className="font-heading text-4xl md:text-5xl">{title}</h1>
        <p className="mt-3 text-muted">{intro}</p>
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  );
}
