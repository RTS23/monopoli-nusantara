import React from 'react';
import { motion } from 'framer-motion';
import { ScrollText, X } from 'lucide-react';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85dvh] rounded-2xl atelier-card overflow-hidden flex flex-col text-[#1D1A16]"
      >
        <div className="px-5 py-4 bg-[#F3EDE2] border-b border-[#1D1A16]/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C6D3F] flex items-center gap-1.5">
              <ScrollText className="w-3.5 h-3.5" />
              Buku Panduan
            </div>
            <h3 className="font-display font-semibold text-2xl leading-tight mt-0.5">
              Aturan Monopoli Nusantara
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#FAF7F1] border border-[#1D1A16]/12 flex items-center justify-center text-[#5C5349] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-3 text-xs sm:text-sm leading-relaxed bg-[#FAF7F1] text-[#5C5349]">
          <section className="p-4 rounded-xl atelier-inset">
            <h4 className="font-display font-semibold text-lg text-[#1D1A16]">
              1. Tujuan Permainan
            </h4>
            <p className="mt-1">
              Jadilah kolektor terakhir yang bertahan dengan mengakuisisi kota-kota Nusantara,
              membangun Rumah Joglo dan Grand Hotel, menarik sewa, serta mengelola likuiditas secara
              strategis.
            </p>
          </section>
          <section className="p-4 rounded-xl atelier-inset">
            <h4 className="font-display font-semibold text-lg text-[#1D1A16]">
              2. Dadu Kembar &amp; Penjara
            </h4>
            <p className="mt-1">
              Melempar <strong className="text-[#1D1A16]">dadu kembar</strong> memberi giliran lempar
              tambahan. Jika kembar <strong className="text-[#1D1A16]">3× berturut-turut</strong>,
              pion langsung ditahan di Penjara. Untuk bebas: lempar kembar (maksimal 3 giliran),
              bayar tebusan Rp 500.000, atau gunakan Kartu Bebas Penjara.
            </p>
          </section>
          <section className="p-4 rounded-xl atelier-inset">
            <h4 className="font-display font-semibold text-lg text-[#1D1A16]">
              3. Sertifikat Properti &amp; Lelang
            </h4>
            <p className="mt-1">
              Saat berhenti di properti kosong, Anda dapat membeli sertifikat sesuai harga resmi.
              Jika menolak membeli (saat opsi Lelang aktif), Bank membuka{' '}
              <strong className="text-[#1D1A16]">Balai Lelang</strong> mulai dari Rp 100.000.
            </p>
          </section>
          <section className="p-4 rounded-xl atelier-inset">
            <h4 className="font-display font-semibold text-lg text-[#1D1A16]">
              4. Bangun Rumah Joglo &amp; Grand Hotel
            </h4>
            <p className="mt-1">
              Kamu bebas membangun di properti milikmu sendiri{' '}
              <strong className="text-[#1D1A16]">tanpa syarat monopoli maupun aturan merata</strong>
              — cukup <strong className="text-[#1D1A16]">singgah kembali di petak kotanya</strong>{' '}
              (properti yang baru dibeli belum bisa langsung dibangun di giliran yang sama).
              Pembangunan dilakukan berurutan dari <strong className="text-[#1D1A16]">1–4 Rumah Joglo</strong>{' '}
              hingga <strong className="text-[#1D1A16]">Grand Hotel</strong>, dengan batas{' '}
              <strong className="text-[#1D1A16]">maksimal 1 kali bangun per properti di setiap giliran</strong>{' '}
              (jika kamu melempar dadu kembar lalu singgah di propertimu yang lain, kamu tetap bisa
              membangun lagi di sana). Jika
              kamu menguasai seluruh kota dalam satu komplek warna (<strong className="text-[#1D1A16]">Monopoli Komplek</strong>),
              seluruh harga sewa di komplek tersebut otomatis dikali{' '}
              <strong className="text-[#1D1A16]">2× lipat</strong> (termasuk rumah &amp; hotel).
            </p>
          </section>
          <section className="p-4 rounded-xl atelier-inset">
            <h4 className="font-display font-semibold text-lg text-[#1D1A16]">
              5. Kartu Kesempatan &amp; Dana Umum (Dek Kreatif Nusantara)
            </h4>
            <p className="mt-1">
              Selain <strong className="text-[#1D1A16]">Dek Klasik</strong>, tersedia{' '}
              <strong className="text-[#1D1A16]">Dek Nusantara Kreatif</strong> berisi kartu{' '}
              <strong className="text-[#1D1A16]">Pilihan Taktis</strong> (2 opsi),{' '}
              <strong className="text-[#1D1A16]">Kartu Simpan</strong> (Voucher Bebas Sewa, Akuisisi
              Paksa, Subsidi KPR 0%/-50%, Dadu Keramat 1–6 langkah),{' '}
              <strong className="text-[#1D1A16]">Event Papan</strong> (Musim Mudik, Festival Wisata,
              Krisis Energi, CFD), serta kartu sosial &amp; risiko tinggi (Arisan Nusantara, Tukar
              Posisi, Lelang Kilat 50%, Dadu Startup Unicorn).
            </p>
          </section>
          <section className="p-4 rounded-xl atelier-inset">
            <h4 className="font-display font-semibold text-lg text-[#1D1A16]">
              6. Mode Tim Opsional (Tim A vs Tim B)
            </h4>
            <p className="mt-1">
              Di Lobby Lokal maupun Online Room P2P, Anda bebas memilih{' '}
              <strong className="text-[#1D1A16]">Tanpa Tim (Individu)</strong> atau{' '}
              <strong className="text-[#1D1A16]">Pilih Tim (Tim A &amp; Tim B)</strong>. Dalam Mode
              Tim, singgah di properti rekan satu tim{' '}
              <strong className="text-[#1D1A16]">bebas biaya sewa</strong>, dan tim menang bersama
              saat seluruh lawan bangkrut.
            </p>
          </section>
          <section className="p-4 rounded-xl atelier-inset">
            <h4 className="font-display font-semibold text-lg text-[#1D1A16]">
              7. Kontrol Kamera 3D &amp; Pintasan
            </h4>
            <p className="mt-1">
              Seret layar untuk memutar papan 360°, cubit atau scroll untuk zoom, ketuk petak 3D
              untuk membuka sertifikat, ketuk dadu di baki kulit untuk melempar, atau tekan{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[#FAF7F1] border border-[#1D1A16]/20 font-mono-num text-[11px] text-[#1D1A16]">
                Space
              </kbd>{' '}
              di desktop.
            </p>
          </section>
        </div>

        <div className="p-4 border-t border-[#1D1A16]/10 bg-[#F3EDE2] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="atelier-btn-primary px-6 py-2 rounded-xl font-semibold text-xs tracking-wider uppercase cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </motion.div>
    </div>
  );
};
