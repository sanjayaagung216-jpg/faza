import React from 'react';
import { PETUNJUK_ITEMS } from '../../constants/initialData';

export function PetunjukPage() {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-[#1F4E78]">
          Panduan Penggunaan Pembukuan Double-Entry
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Ikuti delapan langkah utama berikut agar pencatatan keuangan usaha percetakan, sablon, dan
          kemasan Anda selalu rapi dan seimbang.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {PETUNJUK_ITEMS.map((item, idx) => (
            <article
              key={item.title}
              className="flex gap-4 rounded-lg border border-slate-200 bg-slate-50/50 p-5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#1F4E78] font-mono text-sm font-bold text-white">
                {idx + 1}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
