import React, { useState, useMemo, useEffect } from "react";
import {
  Shield,
  Sparkles,
  BrainCircuit,
  Hammer,
  Calendar,
  Info,
  Clock,
  Compass,
  RefreshCw,
  Play,
  Send,
  Copy,
  Check,
  MessageSquareShare,
  Mic,
  Loader2,
  Volume2,
  Square,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { Solar, Lunar } from "lunar-javascript";

const JIE_QI_VIET: Record<string, string> = {
  冬至: "Đông Chí",
  DONG_ZHI: "Đông Chí",
  小寒: "Tiểu Hàn",
  XIAO_HAN: "Tiểu Hàn",
  大寒: "Đại Hàn",
  DA_HAN: "Đại Hàn",
  立春: "Lập Xuân",
  LI_CHUN: "Lập Xuân",
  雨水: "Vũ Thủy",
  YU_SHUI: "Vũ Thủy",
  惊蛰: "Kinh Trập",
  JING_ZHE: "Kinh Trập",
  春分: "Xuân Phân",
  CHUN_FEN: "Xuân Phân",
  清明: "Thanh Minh",
  QING_MING: "Thanh Minh",
  谷雨: "Cốc Vũ",
  GU_YU: "Cốc Vũ",
  立夏: "Lập Hạ",
  LI_XIA: "Lập Hạ",
  小满: "Tiểu Mãn",
  XIAO_MAN: "Tiểu Mãn",
  芒种: "Mang Chủng",
  MANG_ZHONG: "Mang Chủng",
  芒種: "Mang Chủng",
  夏至: "Hạ Chí",
  XIA_ZHI: "Hạ Chí",
  小暑: "Tiểu Thử",
  XIAO_SHU: "Tiểu Thử",
  大暑: "Đại Thử",
  DA_SHU: "Đại Thử",
  立秋: "Lập Thu",
  LI_QIU: "Lập Thu",
  处暑: "Xử Thử",
  CHU_SHU: "Xử Thử",
  白露: "Bạch Lộ",
  BAI_LU: "Bạch Lộ",
  秋分: "Thu Phân",
  QIU_FEN: "Thu Phân",
  寒露: "Hàn Lộ",
  HAN_LU: "Hàn Lộ",
  霜降: "Sương Giáng",
  SHUANG_JIANG: "Sương Giáng",
  立冬: "Lập Đông",
  LI_DONG: "Lập Đông",
  小雪: "Tiểu Tuyết",
  XIAO_XUE: "Tiểu Tuyết",
  大雪: "Đại Tuyết",
  DA_XUE: "Đại Tuyết",
};

const GAN_VIET: Record<string, string> = {
  甲: "Giáp",
  乙: "Ất",
  丙: "Bính",
  丁: "Đinh",
  戊: "Mậu",
  己: "Kỷ",
  庚: "Canh",
  辛: "Tân",
  壬: "Nhâm",
  癸: "Quý",
};
const ZHI_VIET: Record<string, string> = {
  子: "Tý",
  丑: "Sửu",
  寅: "Dần",
  卯: "Mão",
  辰: "Thìn",
  巳: "Tỵ",
  午: "Ngọ",
  未: "Mùi",
  申: "Thân",
  酉: "Dậu",
  戌: "Tuất",
  亥: "Hợi",
};

const QIMEN_JU_MAP: Record<string, { type: "Yang" | "Yin"; ju: number[] }> = {
  "Đông Chí": { type: "Yang", ju: [1, 7, 4] },
  "Tiểu Hàn": { type: "Yang", ju: [2, 8, 5] },
  "Đại Hàn": { type: "Yang", ju: [3, 9, 6] },
  "Lập Xuân": { type: "Yang", ju: [8, 5, 2] },
  "Vũ Thủy": { type: "Yang", ju: [9, 6, 3] },
  "Kinh Trập": { type: "Yang", ju: [1, 7, 4] },
  "Xuân Phân": { type: "Yang", ju: [3, 9, 6] },
  "Thanh Minh": { type: "Yang", ju: [4, 1, 7] },
  "Cốc Vũ": { type: "Yang", ju: [5, 8, 2] },
  "Lập Hạ": { type: "Yang", ju: [4, 1, 7] },
  "Tiểu Mãn": { type: "Yang", ju: [5, 2, 8] },
  "Mang Chủng": { type: "Yang", ju: [6, 3, 9] },
  "Hạ Chí": { type: "Yin", ju: [9, 3, 6] },
  "Tiểu Thử": { type: "Yin", ju: [8, 2, 5] },
  "Đại Thử": { type: "Yin", ju: [7, 1, 4] },
  "Lập Thu": { type: "Yin", ju: [2, 5, 8] },
  "Xử Thử": { type: "Yin", ju: [1, 4, 7] },
  "Bạch Lộ": { type: "Yin", ju: [9, 3, 6] },
  "Thu Phân": { type: "Yin", ju: [7, 1, 4] },
  "Hàn Lộ": { type: "Yin", ju: [6, 9, 3] },
  "Sương Giáng": { type: "Yin", ju: [5, 8, 2] },
  "Lập Đông": { type: "Yin", ju: [6, 9, 3] },
  "Tiểu Tuyết": { type: "Yin", ju: [5, 8, 2] },
  "Đại Tuyết": { type: "Yin", ju: [4, 7, 1] },
};

const SAN_QI_LIU_YI = [
  "Mậu",
  "Kỷ",
  "Canh",
  "Tân",
  "Nhâm",
  "Quý",
  "Đinh",
  "Bính",
  "Ất",
];
const JIU_XING_DEFAULT: Record<number, string> = {
  1: "T.Bồng",
  2: "T.Nhuế",
  3: "T.Xung",
  4: "T.Phụ",
  5: "T.Cầm",
  6: "T.Tâm",
  7: "T.Trụ",
  8: "T.Nhậm",
  9: "T.Anh",
};
const BA_MEN_DEFAULT: Record<number, string> = {
  1: "Hưu",
  2: "Tử",
  3: "Thương",
  4: "Đỗ",
  5: "---",
  6: "Khai",
  7: "Kinh",
  8: "Sinh",
  9: "Cảnh",
};

const GRID_DISPLAY_ORDER = [4, 9, 2, 3, 5, 7, 8, 1, 6];

const XUN_SHOU_MAP: Record<string, string> = {
  GiápTý: "Mậu",
  GiápTuất: "Kỷ",
  GiápThân: "Canh",
  GiápNgọ: "Tân",
  GiápThìn: "Nhâm",
  GiápDần: "Quý",
};

const GANS = [
  "Giáp",
  "Ất",
  "Bính",
  "Đinh",
  "Mậu",
  "Kỷ",
  "Canh",
  "Tân",
  "Nhâm",
  "Quý",
];
const ZHIS = [
  "Tý",
  "Sửu",
  "Dần",
  "Mão",
  "Thìn",
  "Tỵ",
  "Ngọ",
  "Mùi",
  "Thân",
  "Dậu",
  "Tuất",
  "Hợi",
];

const GAN_CHI_60 = Array.from(
  { length: 60 },
  (_, i) => GANS[i % 10] + ZHIS[i % 12],
);

const getXunShou = (can: string, zhi: string) => {
  const bazi = can + zhi;
  const idx = GAN_CHI_60.indexOf(bazi);
  if (idx === -1) return "GiápTý";
  const xunIdx = Math.floor(idx / 10) * 10;
  return GAN_CHI_60[xunIdx];
};

interface Props {
  onRequireApiKey?: () => void;
}

export default function KyMonTab({ onRequireApiKey }: Props) {
  const { t } = useLanguage();
  const [kyMonQuestion, setKyMonQuestion] = useState("");
  const [interimKyMonQuestion, setInterimKyMonQuestion] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [kyMonChat, setKyMonChat] = useState<
    { role: "user" | "model"; text: string }[]
  >([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Warm up voices
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = (text: string, index: number) => {
    if (!("speechSynthesis" in window)) {
      alert("Trình duyệt của bạn không hỗ trợ tính năng đọc văn bản.");
      return;
    }

    if (speakingIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
    } else {
      window.speechSynthesis.cancel();
      const plainText = text
        .replace(/[*_#`\[\]]/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/(\r\n|\n|\r)/gm, " ")
        .trim();

      const utterance = new SpeechSynthesisUtterance(plainText);

      // Select Vietnamese voice if available
      const voices = window.speechSynthesis.getVoices();
      const viVoice = voices.find((v) => v.lang.toLowerCase().includes("vi"));
      if (viVoice) {
        utterance.voice = viVoice;
      }
      utterance.lang = "vi-VN";
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      utterance.onstart = () => {
        setSpeakingIndex(index);
      };

      utterance.onend = () => {
        setSpeakingIndex(null);
      };

      utterance.onerror = (e) => {
        console.error("Speech Error:", e);
        setSpeakingIndex(null);
      };

      window.speechSynthesis.speak(utterance);
    }
  };

  useEffect(() => {
    if (chatEndRef.current && kyMonChat.length > 0) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [kyMonChat]);

  const getLocalISOString = (date: Date) => {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };

  const [selectedDate, setSelectedDate] = useState(() =>
    getLocalISOString(new Date()),
  );
  const [isAutoTime, setIsAutoTime] = useState(true);

  useEffect(() => {
    if (!isAutoTime) return;
    const timer = setInterval(() => {
      setSelectedDate(getLocalISOString(new Date()));
    }, 15000);
    return () => clearInterval(timer);
  }, [isAutoTime]);

  const qmdgData = useMemo(() => {
    const now = new Date(selectedDate);
    const solar = Solar.fromDate(now);
    const lunar = Lunar.fromSolar(solar);
    const eightChar = lunar.getEightChar();

    const hCanRaw = eightChar.getTimeGan();
    const hZhiRaw = eightChar.getTimeZhi();
    const hourCan = GAN_VIET[hCanRaw] || hCanRaw;
    const hourZhi = ZHI_VIET[hZhiRaw] || hZhiRaw;
    const hourBazi = `${hourCan}${hourZhi}`;

    const dayCanRaw = eightChar.getDayGan();
    const dayZhiRaw = eightChar.getDayZhi();
    const dayCan = GAN_VIET[dayCanRaw] || dayCanRaw;
    const dayZhi = ZHI_VIET[dayZhiRaw] || dayZhiRaw;
    const dayBazi = `${dayCan}${dayZhi}`;

    const jieQiTable = lunar.getJieQiTable();
    let currentJieQi = "";
    let latestJieDate = new Date(0);

    Object.entries(jieQiTable).forEach(([name, time]) => {
      const vietName = JIE_QI_VIET[name];
      if (vietName && QIMEN_JU_MAP[vietName]) {
        const jieDate = new Date(
          (time as any).getYear(),
          (time as any).getMonth() - 1,
          (time as any).getDay(),
          (time as any).getHour(),
          (time as any).getMinute(),
          (time as any).getSecond(),
        );
        if (jieDate <= now && jieDate > latestJieDate) {
          latestJieDate = jieDate;
          currentJieQi = vietName;
        }
      }
    });

    if (!currentJieQi) currentJieQi = "Đông Chí";
    const jieQi = currentJieQi;

    let yuanIdx = 0;
    if (["Tý", "Ngọ", "Mão", "Dậu"].includes(dayZhi)) yuanIdx = 0;
    else if (["Dần", "Thân", "Tỵ", "Hợi"].includes(dayZhi)) yuanIdx = 1;
    else yuanIdx = 2;

    const yuanName = yuanIdx === 0 ? "Thượng" : yuanIdx === 1 ? "Trung" : "Hạ";
    const type = QIMEN_JU_MAP[jieQi]?.type || "Yang";
    const ju = QIMEN_JU_MAP[jieQi]?.ju[yuanIdx] || 1;

    const diaBan: Record<number, string> = {};
    for (let i = 0; i < 9; i++) {
      const can = SAN_QI_LIU_YI[i];
      let pos;
      if (type === "Yang") {
        pos = ((ju + i - 1) % 9) + 1;
      } else {
        pos = ((ju - i - 1 + 18) % 9) + 1;
      }
      diaBan[pos] = can;
    }

    const xunShouBazi = getXunShou(hourCan, hourZhi);
    const xunShouCan = XUN_SHOU_MAP[xunShouBazi];

    let xunShouPos = 1;
    for (let p = 1; p <= 9; p++) {
      if (diaBan[p] === xunShouCan) {
        xunShouPos = p;
        break;
      }
    }

    const originPosForStar = xunShouPos === 5 ? 2 : xunShouPos;
    const zhiFuStarIdentity = JIU_XING_DEFAULT[originPosForStar];
    const zhiShiGateIdentity = BA_MEN_DEFAULT[originPosForStar];

    const STAR_HOUSES = [1, 8, 3, 4, 9, 2, 7, 6];
    const thienBan: Record<number, string> = {};
    const cuuTinh: Record<number, string> = {};

    let hourCanGroundPos = 1;
    for (let p = 1; p <= 9; p++) {
      if (diaBan[p] === hourCan) {
        hourCanGroundPos = p;
        break;
      }
    }
    if (hourCan === "Giáp") {
      hourCanGroundPos = xunShouPos;
    }

    const targetStarPos = hourCanGroundPos === 5 ? 2 : hourCanGroundPos;
    const startIdx = STAR_HOUSES.indexOf(originPosForStar);
    const endIdx = STAR_HOUSES.indexOf(targetStarPos);

    if (startIdx !== -1 && endIdx !== -1) {
      const offset = (endIdx - startIdx + 8) % 8;
      STAR_HOUSES.forEach((p, i) => {
        const sourceP = STAR_HOUSES[(i - offset + 8) % 8];
        cuuTinh[p] = JIU_XING_DEFAULT[sourceP];
        thienBan[p] = diaBan[sourceP];
      });
    } else {
      STAR_HOUSES.forEach((p) => {
        cuuTinh[p] = JIU_XING_DEFAULT[p];
        thienBan[p] = diaBan[p];
      });
    }
    thienBan[5] = diaBan[5];
    cuuTinh[5] = JIU_XING_DEFAULT[5];

    const xunZhi = xunShouBazi.substring(4);
    const xunZhiIdx = ZHIS.indexOf(xunZhi);
    const hZhiIdx = ZHIS.indexOf(hourZhi);
    const hourSteps = (hZhiIdx - xunZhiIdx + 12) % 12;

    let zhiShiPos = xunShouPos;
    for (let s = 0; s < hourSteps; s++) {
      if (type === "Yang") {
        zhiShiPos++;
        if (zhiShiPos > 9) zhiShiPos = 1;
      } else {
        zhiShiPos--;
        if (zhiShiPos < 1) zhiShiPos = 9;
      }
    }
    const finalGatePos =
      zhiShiPos === 5 ? (type === "Yang" ? 2 : 8) : zhiShiPos;

    const batMon: Record<number, string> = {};
    const gStartIdx = STAR_HOUSES.indexOf(originPosForStar);
    const gEndIdx = STAR_HOUSES.indexOf(finalGatePos);

    if (gStartIdx !== -1 && gEndIdx !== -1) {
      const offset = (gEndIdx - gStartIdx + 8) % 8;
      STAR_HOUSES.forEach((p, i) => {
        const sourceP = STAR_HOUSES[(i - offset + 8) % 8];
        batMon[p] = BA_MEN_DEFAULT[sourceP];
      });
    } else {
      STAR_HOUSES.forEach((p) => (batMon[p] = BA_MEN_DEFAULT[p]));
    }

    const batThan: Record<number, string> = {};
    const thanOrder = ["T.Phù", "Xà", "Âm", "Hợp", "Hổ", "Vũ", "Địa", "Thiên"];
    const tStartIdx = STAR_HOUSES.indexOf(targetStarPos);

    if (tStartIdx !== -1) {
      STAR_HOUSES.forEach((p, i) => {
        const pIdx = STAR_HOUSES.indexOf(p);
        let thanIdx;
        if (type === "Yang") thanIdx = (pIdx - tStartIdx + 8) % 8;
        else thanIdx = (tStartIdx - pIdx + 8) % 8;
        batThan[p] = thanOrder[thanIdx];
      });
    }

    return {
      lunar,
      solar,
      eightChar,
      jieQi,
      type,
      ju,
      xunShou: xunShouBazi,
      zhiFu: zhiFuStarIdentity,
      zhiShi: zhiShiGateIdentity,
      diaBan,
      thienBan,
      cuuTinh,
      batMon,
      batThan,
      now,
      hourBazi,
      dayBazi,
      yuanName,
    };
  }, [selectedDate]);

  return (
    <div className="flex flex-col w-full max-w-full mx-auto gap-4 animate-in fade-in duration-700">
      {/* Header Banner */}
      <div className="bg-[#fcf8f1] rounded-3xl p-1.5 sm:p-4 shadow-xl border border-amber-100 flex flex-col sm:flex-row justify-between items-center gap-4 overflow-hidden relative">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 bg-amber-200/10 rounded-full blur-3xl opacity-50" />
        <div className="flex items-center gap-4 relative z-10 w-full sm:w-auto">
          <div className="w-12 h-12 rounded-xl bg-amber-500/5 border border-amber-500/10 flex items-center justify-center shrink-0 shadow-inner">
            <Shield className="w-7 h-7 text-amber-600" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-amber-950 tracking-tight leading-tight uppercase font-serif">
              Kỳ Môn Độn Giáp
            </h2>
            <p className="text-amber-800/40 text-xs flex items-center gap-2 mt-0.5 truncate uppercase tracking-widest font-black">
              <Compass className="w-3 h-3 text-amber-500/60" /> Bát Trận Chi Đồ
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-2 relative z-10 w-full sm:w-auto justify-center sm:justify-end">
          <div className="px-3 py-2 bg-white rounded-xl border border-amber-100 flex items-center gap-2 w-full sm:w-auto justify-center shadow-sm">
            <Clock className="w-3.5 h-3.5 text-amber-600/50" />
            <input
              type="datetime-local"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setIsAutoTime(false);
              }}
              className="text-xs font-bold text-amber-900 bg-transparent outline-none cursor-pointer font-mono"
            />
          </div>
          <div className="px-3 py-2 bg-amber-50 rounded-xl border border-amber-200 flex items-center gap-3 w-full sm:w-auto justify-center min-w-[140px] shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-amber-700 uppercase leading-tight">
                {qmdgData.jieQi}
              </span>
              <span className="text-[9px] font-bold text-amber-800/40 uppercase leading-tight tracking-tighter">
                {qmdgData.type === "Yang" ? "Dương" : "Âm"} {qmdgData.yuanName}{" "}
                {qmdgData.ju} Cục
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6 mb-2">
        <div className="space-y-6">
          <div className="bg-[#fefaf3] rounded-3xl p-2 sm:p-6 shadow-xl border border-amber-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-200/10 rounded-full blur-3xl -mr-16 -mt-16" />
            <div className="grid grid-cols-3 gap-2 sm:gap-4 aspect-square w-full max-w-[450px] sm:max-w-[360px] md:max-w-[320px] mx-auto relative z-10">
              {GRID_DISPLAY_ORDER.map((pos) => (
                <div
                  key={pos}
                  className="bg-white/90 backdrop-blur-sm border border-amber-200 rounded-2xl p-2 sm:p-3 flex flex-col justify-between hover:bg-amber-50 transition-all duration-300 group shadow-md ring-1 ring-amber-200"
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-[8px] sm:text-[9px] font-bold text-amber-900/60 font-mono tracking-tighter">
                      {pos}
                    </span>
                    <span className="text-[8px] sm:text-[9px] font-black text-amber-900/60 uppercase tracking-widest leading-none">
                      {pos === 1
                        ? "Khảm"
                        : pos === 2
                          ? "Khôn"
                          : pos === 3
                            ? "Chấn"
                            : pos === 4
                              ? "Tốn"
                              : pos === 9
                                ? "Ly"
                                : pos === 7
                                  ? "Đoài"
                                  : pos === 6
                                    ? "Càn"
                                    : pos === 8
                                      ? "Cấn"
                                      : "Trung"}
                    </span>
                  </div>

                  <div className="flex flex-col items-center justify-center flex-1 py-1 gap-0.5 relative">
                    <span className="text-[10px] sm:text-[11px] font-black text-amber-800 uppercase tracking-widest h-3.5 mb-1 text-center scale-90 sm:scale-100 drop-shadow-sm">
                      {qmdgData.batThan[pos] || "---"}
                    </span>

                    <div className="flex items-center justify-center w-full px-5 sm:px-7 relative">
                      <div className="absolute left-[-15px] top-1/2 -translate-y-1/2 flex items-center justify-center w-8">
                        <span className="text-[10px] sm:text-[11px] font-black text-amber-900/60 rotate-[-90deg] origin-center whitespace-nowrap uppercase tracking-tighter">
                          {qmdgData.cuuTinh[pos] || "---"}
                        </span>
                      </div>

                      <div className="flex flex-col items-center gap-0 min-w-[28px]">
                        <span className="text-xl sm:text-2xl font-black text-black leading-none drop-shadow-sm font-serif">
                          {qmdgData.thienBan[pos] || "---"}
                        </span>
                        <div className="w-6 h-[1px] bg-amber-200 my-1" />
                        <span className="text-[14px] sm:text-[15px] font-black text-amber-800/70 font-serif lowercase">
                          {qmdgData.diaBan[pos]}
                        </span>
                      </div>

                      <div className="absolute right-[-15px] top-1/2 -translate-y-1/2 flex items-center justify-center w-8">
                        <span className="text-[10px] sm:text-[11px] font-black text-emerald-700 rotate-[90deg] origin-center whitespace-nowrap uppercase tracking-tighter">
                          {qmdgData.batMon[pos] || "---"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-[640px] mx-auto">
              {[
                { l: "Trực Phù", v: qmdgData.zhiFu },
                { l: "Trực Sử", v: qmdgData.zhiShi },
                { l: "Ngày", v: qmdgData.dayBazi },
                { l: "Tuần Thủ", v: qmdgData.xunShou },
              ].map((i, idx) => (
                <div
                  key={idx}
                  className="bg-white p-3 rounded-2xl border border-amber-100 flex flex-col items-center justify-center shadow-sm hover:shadow-md transition-all"
                >
                  <span className="text-[8px] font-bold text-amber-900/40 uppercase tracking-widest leading-none mb-1.5">
                    {i.l}
                  </span>
                  <span className="text-[14px] font-black text-amber-950 font-serif">
                    {i.v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
