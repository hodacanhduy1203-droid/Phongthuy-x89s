import React, {
	useState,
	useEffect,
	useCallback,
	useMemo,
	useRef,
} from "react";
import { Solar, Lunar, LunarUtil } from "lunar-javascript";
import {
	GenerateContentResponse,
} from "@google/genai";
import {
	PieChart,
	Pie,
	Cell,
	ResponsiveContainer,
	Tooltip,
	Legend,
} from "recharts";
import { motion, AnimatePresence } from "motion/react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { HEXAGRAM_MEANINGS } from "./hexagramMeanings";
import { TRIGRAM_NATURES, HEXAGRAM_RELATIONS } from "./hexagramDetails";
import {
	Heart,
	Calendar,
	Info,
	ChevronDown,
	Sparkles,
	User,
	UserCircle,
	Clock,
	Globe,
	CircleDot,
	AlertCircle,
	BrainCircuit,
	MessageSquareShare,
	Send,
	Zap,
	Copy,
	Check,
	Save,
	Users,
	Trash2,
	FolderOpen,
	Plus,
	KeyRound,
	Settings,
	Book,
	Hand,
	Compass,
	Menu,
	RefreshCw,
} from "lucide-react";
import { XemNgayTab } from "./components/XemNgayTab";
import { ThaiToTab } from "./components/ThaiToTab";
import KyMonTab from "./components/KyMonTab";
import AdminModal from "./components/AdminModal";
import { auth } from "./services/firebaseService";
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider } from "firebase/auth";

declare global {
	interface Window {
		aistudio?: {
			hasSelectedApiKey: () => Promise<boolean>;
			openSelectKey: () => Promise<void>;
		};
	}
}

// Helper to get Gemini AI instance with the correct key

function sumDigits(num: number): number {
	let current = num;
	while (current >= 10) {
		current = String(current)
			.split("")
			.reduce((acc, digit) => acc + Number(digit), 0);
	}
	return current;
}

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

const GAN_INFO: Record<string, { element: string; polarity: "Yang" | "Yin" }> =
	{
		Giáp: { element: "Mộc", polarity: "Yang" },
		Ất: { element: "Mộc", polarity: "Yin" },
		Bính: { element: "Hỏa", polarity: "Yang" },
		Đinh: { element: "Hỏa", polarity: "Yin" },
		Mậu: { element: "Thổ", polarity: "Yang" },
		Kỷ: { element: "Thổ", polarity: "Yin" },
		Canh: { element: "Kim", polarity: "Yang" },
		Tân: { element: "Kim", polarity: "Yin" },
		Nhâm: { element: "Thủy", polarity: "Yang" },
		Quý: { element: "Thủy", polarity: "Yin" },
	};

const ZHI_INFO: Record<string, { element: string; polarity: "Yang" | "Yin" }> =
	{
		Tý: { element: "Thủy", polarity: "Yang" },
		Sửu: { element: "Thổ", polarity: "Yin" },
		Dần: { element: "Mộc", polarity: "Yang" },
		Mão: { element: "Mộc", polarity: "Yin" },
		Thìn: { element: "Thổ", polarity: "Yang" },
		Tỵ: { element: "Hỏa", polarity: "Yin" },
		Ngọ: { element: "Hỏa", polarity: "Yang" },
		Mùi: { element: "Thổ", polarity: "Yin" },
		Thân: { element: "Kim", polarity: "Yang" },
		Dậu: { element: "Kim", polarity: "Yin" },
		Tuất: { element: "Thổ", polarity: "Yang" },
		Hợi: { element: "Thủy", polarity: "Yin" },
	};

const TANG_DON: Record<string, string[]> = {
	Tý: ["Quý"],
	Sửu: ["Kỷ", "Quý", "Tân"],
	Dần: ["Giáp", "Bính", "Mậu"],
	Mão: ["Ất"],
	Thìn: ["Mậu", "Ất", "Quý"],
	Tỵ: ["Bính", "Canh", "Mậu"],
	Ngọ: ["Đinh", "Kỷ"],
	Mùi: ["Kỷ", "Đinh", "Ất"],
	Thân: ["Canh", "Nhâm", "Mậu"],
	Dậu: ["Tân"],
	Tuất: ["Mậu", "Tân", "Đinh"],
	Hợi: ["Nhâm", "Giáp"],
};

const TRUONG_SINH_STAGES = [
	"Trường sinh",
	"Mộc dục",
	"Quan đới",
	"Lâm quan",
	"Đế vượng",
	"Suy",
	"Bệnh",
	"Tử",
	"Mộ",
	"Tuyệt",
	"Thai",
	"Dưỡng",
];

const TRUONG_SINH_START: Record<
	string,
	{ startZhi: string; direction: 1 | -1 }
> = {
	Giáp: { startZhi: "Hợi", direction: 1 },
	Bính: { startZhi: "Dần", direction: 1 },
	Mậu: { startZhi: "Dần", direction: 1 },
	Canh: { startZhi: "Tỵ", direction: 1 },
	Nhâm: { startZhi: "Thân", direction: 1 },
	Ất: { startZhi: "Ngọ", direction: -1 },
	Đinh: { startZhi: "Dậu", direction: -1 },
	Kỷ: { startZhi: "Dậu", direction: -1 },
	Tân: { startZhi: "Tý", direction: -1 },
	Quý: { startZhi: "Mão", direction: -1 },
};

function getTruongSinh(gan: string, zhi: string) {
	const config = TRUONG_SINH_START[gan];
	if (!config) return "";
	const startIndex = ZHIS.indexOf(config.startZhi);
	const targetIndex = ZHIS.indexOf(zhi);
	let steps = (targetIndex - startIndex + 12) % 12;
	if (config.direction === -1) {
		steps = (startIndex - targetIndex + 12) % 12;
	}
	return TRUONG_SINH_STAGES[steps];
}

function getThapThan(dayGan: string, targetGan: string) {
	const dayInfo = GAN_INFO[dayGan];
	const targetInfo = GAN_INFO[targetGan];
	if (!dayInfo || !targetInfo) return "";

	const elements = ["Mộc", "Hỏa", "Thổ", "Kim", "Thủy"];
	const dayElemIdx = elements.indexOf(dayInfo.element);
	const targetElemIdx = elements.indexOf(targetInfo.element);
	const diff = (targetElemIdx - dayElemIdx + 5) % 5;

	// Âm gặp Âm, Dương gặp Dương (Cùng dấu) => Tỷ, Thực, T.Tài, Sát, Kiêu
	// Âm gặp Dương, Dương gặp Âm (Khác dấu) => Kiếp, Thương, C.Tài, Quan, Ấn
	const samePolarity = dayInfo.polarity === targetInfo.polarity;

	if (diff === 0) return samePolarity ? "Tỷ" : "Kiếp";
	if (diff === 1) return samePolarity ? "Thực" : "Thương";
	if (diff === 2) return samePolarity ? "T.Tài" : "C.Tài";
	if (diff === 3) return samePolarity ? "Sát" : "Quan";
	if (diff === 4) return samePolarity ? "Kiêu" : "Ấn";

	return "";
}

const ZHI_XUNG: Record<string, string> = {
	Tý: "Ngọ",
	Ngọ: "Tý",
	Sửu: "Mùi",
	Mùi: "Sửu",
	Dần: "Thân",
	Thân: "Dần",
	Mão: "Dậu",
	Dậu: "Mão",
	Thìn: "Tuất",
	Tuất: "Thìn",
	Tỵ: "Hợi",
	Hợi: "Tỵ",
};

const ZHI_HOP: Record<string, string> = {
	Tý: "Sửu",
	Sửu: "Tý",
	Dần: "Hợi",
	Hợi: "Dần",
	Mão: "Tuất",
	Tuất: "Mão",
	Thìn: "Dậu",
	Dậu: "Thìn",
	Tỵ: "Thân",
	Thân: "Tỵ",
	Ngọ: "Mùi",
	Mùi: "Ngọ",
};

const GAN_HOP: Record<string, string> = {
	Giáp: "Kỷ",
	Kỷ: "Giáp",
	Ất: "Canh",
	Canh: "Ất",
	Bính: "Tân",
	Tân: "Bính",
	Đinh: "Nhâm",
	Nhâm: "Đinh",
	Mậu: "Quý",
	Quý: "Mậu",
};

const ELEMENT_KHAC: Record<string, string> = {
	Mộc: "Thổ",
	Thổ: "Thủy",
	Thủy: "Hỏa",
	Hỏa: "Kim",
	Kim: "Mộc",
};

function isThienKhacDiaXung(g1: string, z1: string, g2: string, z2: string) {
	if (ZHI_XUNG[z1] !== z2) return false;
	const e1 = GAN_INFO[g1]?.element;
	const e2 = GAN_INFO[g2]?.element;
	return ELEMENT_KHAC[e1] === e2 || ELEMENT_KHAC[e2] === e1;
}

function isThienHopDiaHop(g1: string, z1: string, g2: string, z2: string) {
	return GAN_HOP[g1] === g2 && ZHI_HOP[z1] === z2;
}

function getInteractionBgClass(gan: string, zhi: string, pillars: any[]) {
	const isTKDX = pillars.some((p) =>
		isThienKhacDiaXung(gan, zhi, p.gan, p.zhi),
	);
	const isTHDH = pillars.some((p) => isThienHopDiaHop(gan, zhi, p.gan, p.zhi));
	if (isTKDX) return "bg-[#FADBD8]"; // Soft Red for Clash
	if (isTHDH) return "bg-[#D1F2EB]"; // Soft Green for Harmony
	return "";
}

function getInteractionTextClass(gan: string, zhi: string, pillars: any[]) {
	const isTKDX = pillars.some((p) =>
		isThienKhacDiaXung(gan, zhi, p.gan, p.zhi),
	);
	const isTHDH = pillars.some((p) => isThienHopDiaHop(gan, zhi, p.gan, p.zhi));
	if (isTKDX || isTHDH) return "text-slate-900 font-bold";
	return "text-slate-500 font-medium";
}

function getThapThanClass(dayElement: string, targetElement: string) {
	if (!dayElement || !targetElement) return "";
	const elements = ["Mộc", "Hỏa", "Thổ", "Kim", "Thủy"];
	const dayIdx = elements.indexOf(dayElement);
	const targetIdx = elements.indexOf(targetElement);
	const diff = (targetIdx - dayIdx + 5) % 5;

	switch (diff) {
		case 0:
			return "Tỷ Kiếp";
		case 1:
			return "Thực Thương";
		case 2:
			return "Tài Tinh";
		case 3:
			return "Quan Sát";
		case 4:
			return "Ấn Tinh";
		default:
			return "";
	}
}

const NINE_STAR_MAP: Record<string, string> = {
	一: "1",
	二: "2",
	三: "3",
	四: "4",
	五: "5",
	六: "6",
	七: "7",
	八: "8",
	九: "9",
};

const NAYIN_MAP: Record<string, string> = {
	海中金: "Hải Trung Kim",
	炉中火: "Lư Trung Hỏa",
	大林木: "Đại Lâm Mộc",
	路旁土: "Lộ Bàng Thổ",
	剑锋金: "Kiếm Phong Kim",
	山头火: "Sơn Đầu Hỏa",
	涧下水: "Giản Hạ Thủy",
	城头土: "Thành Đầu Thổ",
	白蜡金: "Bạch Lạp Kim",
	杨柳木: "Dương Liễu Mộc",
	泉中水: "Tuyền Trung Thủy",
	屋上土: "Ốc Thượng Thổ",
	霹雳火: "Tích Lịch Hỏa",
	松柏木: "Tùng Bách Mộc",
	长流水: "Trường Lưu Thủy",
	沙中金: "Sa Trung Kim",
	山下火: "Sơn Hạ Hỏa",
	平地木: "Bình Địa Mộc",
	壁上土: "Bích Thượng Thổ",
	金箔金: "Kim Bạch Kim",
	覆灯火: "Phúc Đăng Hỏa",
	天河水: "Thiên Hà Thủy",
	大驿土: "Đại Dịch Thổ",
	钗钏金: "Thoa Xuyến Kim",
	桑柘木: "Tang Đố Mộc",
	大溪水: "Đại Khê Thủy",
	沙中土: "Sa Trung Thổ",
	天上火: "Thiên Thượng Hỏa",
	石榴木: "Thạch Lựu Mộc",
	大海水: "Đại Hải Thủy",
	"Giản Hạ Thủy": "Giản Hạ Thủy",
	"Tuyền Trung Thủy": "Tuyền Trung Thủy",
	"Trường Lưu Thủy": "Trường Lưu Thủy",
	"Thiên Hà Thủy": "Thiên Hà Thủy",
	"Đại Khê Thủy": "Đại Khê Thủy",
	"Đại Hải Thủy": "Đại Hải Thủy",
	"Sơn Đầu Hỏa": "Sơn Đầu Hỏa",
	"Sơn Hạ Hỏa": "Sơn Hạ Hỏa",
	"Lư Trung Hỏa": "Lư Trung Hỏa",
	"Tích Lịch Hỏa": "Tích Lịch Hỏa",
	"Thiên Thượng Hỏa": "Thiên Thượng Hỏa",
	"Phúc Đăng Hỏa": "Phúc Đăng Hỏa",
	"Kiếm Phong Kim": "Kiếm Phong Kim",
	"Bạch Lạp Kim": "Bạch Lạp Kim",
	"Sa Trung Kim": "Sa Trung Kim",
	"Kim Bạch Kim": "Kim Bạch Kim",
	"Thoa Xuyến Kim": "Thoa Xuyến Kim",
	"Hải Trung Kim": "Hải Trung Kim",
	"Đại Lâm Mộc": "Đại Lâm Mộc",
	"Tùng Bách Mộc": "Tùng Bách Mộc",
	"Dương Liễu Mộc": "Dương Liễu Mộc",
	"Bình Địa Mộc": "Bình Địa Mộc",
	"Tang Đố Mộc": "Tang Đố Mộc",
	"Thạch Lựu Mộc": "Thạch Lựu Mộc",
	"Lộ Bàng Thổ": "Lộ Bàng Thổ",
	"Thành Đầu Thổ": "Thành Đầu Thổ",
	"Ốc Thượng Thổ": "Ốc Thượng Thổ",
	"Bích Thượng Thổ": "Bích Thượng Thổ",
	"Đại Dịch Thổ": "Đại Dịch Thổ",
	"Sa Trung Thổ": "Sa Trung Thổ",
};

const ELEMENT_COLORS: Record<string, string> = {
	Kim: "#999",
	Mộc: "#10b981",
	Thủy: "#3b82f6",
	Hỏa: "#ef4444",
	Thổ: "#f59e0b",
};

function getThaiNguyen(monthGan: string, monthZhi: string) {
	const ganIdx = (GANS.indexOf(monthGan) + 1) % 10;
	const zhiIdx = (ZHIS.indexOf(monthZhi) + 3) % 12;
	return `${GANS[ganIdx]} ${ZHIS[zhiIdx]}`;
}

function getMenhCung(monthZhiIdx: number, hourZhiIdx: number, yearGan: string) {
	// Mệnh Cung calculation starting index from Dần (寅) = 1
	// ZHIS: Tý=0, Sửu=1, Dần=2, Mão=3, Thìn=4, Tị=5, Ngọ=6, Mùi=7, Thân=8, Dậu=9, Tuất=10, Hợi=11
	const m = ((monthZhiIdx - 2 + 12) % 12) + 1;
	const h = ((hourZhiIdx - 2 + 12) % 12) + 1;
	const sum = m + h;
	let res = sum <= 14 ? 14 - sum : 26 - sum;
	if (res === 0) res = 12;

	// Convert back to ZHIS index (Dần=1 -> index 2)
	const branchIdx = (res + 1) % 12;
	const branch = ZHIS[branchIdx];

	const yearGanIdx = GANS.indexOf(yearGan);
	const month1CanIdx = ((yearGanIdx % 5) * 2 + 2) % 10;
	const diff = (branchIdx - 2 + 12) % 12;
	const stemIdx = (month1CanIdx + diff) % 10;
	const stem = GANS[stemIdx];

	return `${stem} ${branch}`;
}

function getKhongVong(gan: string, zhi: string) {
	const gIdx = GANS.indexOf(gan);
	const zIdx = ZHIS.indexOf(zhi);
	let res = zIdx - gIdx;
	if (res < 0) res += 12;
	const kv1 = (res + 10) % 12;
	const kv2 = (res + 11) % 12;
	return `${ZHIS[kv1]} - ${ZHIS[kv2]}`;
}

function getShenSha(
	dayGan: string,
	yearZhi: string,
	monthZhi: string,
	dayZhi: string,
	hourZhi: string,
	yearGan: string,
	pillars: any[],
) {
	const stars: Record<string, string[]> = {
		year: [],
		month: [],
		day: [],
		hour: [],
	};

	const zhis = [yearZhi, monthZhi, dayZhi, hourZhi];
	const gans = [pillars[0].gan, pillars[1].gan, pillars[2].gan, pillars[3].gan];
	const keys: ("year" | "month" | "day" | "hour")[] = [
		"year",
		"month",
		"day",
		"hour",
	];

	// 1. Thiên Ất Quý Nhân (Nhật Can hoặc Niên Can)
	const thienAtTable: Record<string, string[]> = {
		Giáp: ["Sửu", "Mùi"],
		Mậu: ["Sửu", "Mùi"],
		Ất: ["Tý", "Thân"],
		Kỷ: ["Tý", "Thân"],
		Bính: ["Hợi", "Dậu"],
		Đinh: ["Hợi", "Dậu"],
		Canh: ["Dần", "Ngọ"],
		Tân: ["Dần", "Ngọ"],
		Nhâm: ["Mão", "Tỵ"],
		Quý: ["Mão", "Tỵ"],
	};
	zhis.forEach((z, i) => {
		if (thienAtTable[dayGan]?.includes(z)) stars[keys[i]].push("Thiên Ất QN");
		if (thienAtTable[yearGan]?.includes(z))
			stars[keys[i]].push("Niên Quý Nhân");
	});

	// 2. Thiên Đức Quý Nhân (Chi Tháng tra Can/Chi)
	const thienDucTable: Record<string, string> = {
		Tý: "Tỵ",
		Sửu: "Canh",
		Dần: "Đinh",
		Mão: "Thân",
		Thìn: "Nhâm",
		Tỵ: "Tân",
		Ngọ: "Hợi",
		Mùi: "Giáp",
		Thân: "Quý",
		Dậu: "Dần",
		Tuất: "Bính",
		Hợi: "Ất",
	};
	const tdVal = thienDucTable[monthZhi];
	zhis.forEach((z, i) => {
		if (z === tdVal || gans[i] === tdVal) stars[keys[i]].push("Thiên Đức");
	});

	// 3. Nguyệt Đức Quý Nhân (Chi Tháng tra Thiên Can)
	const nguyetDucTable: Record<string, string> = {
		Dần: "Bính",
		Ngọ: "Bính",
		Tuất: "Bính",
		Thân: "Nhâm",
		Tý: "Nhâm",
		Thìn: "Nhâm",
		Hợi: "Giáp",
		Mão: "Giáp",
		Mùi: "Giáp",
		Tỵ: "Canh",
		Dậu: "Canh",
		Sửu: "Canh",
	};
	const ndVal = nguyetDucTable[monthZhi];
	gans.forEach((g, i) => {
		if (g === ndVal) stars[keys[i]].push("Nguyệt Đức");
	});

	// 4. Hoa Cái (Chi Ngày hoặc Chi Năm)
	// User Prompt rules: Dần Ngọ Tuất -> Tuất, Thân Tý Thìn -> Tuất, Tỵ Dậu Sửu -> Thìn, Hợi Mão Mùi -> Ngọ
	const hoaCaiRule = (zhi: string) => {
		if (["Dần", "Ngọ", "Tuất"].includes(zhi)) return "Tuất";
		if (["Thân", "Tý", "Thìn"].includes(zhi)) return "Tuất";
		if (["Tỵ", "Dậu", "Sửu"].includes(zhi)) return "Thìn";
		if (["Hợi", "Mão", "Mùi"].includes(zhi)) return "Ngọ";
		return "";
	};
	const hcDay = hoaCaiRule(dayZhi);
	const hcYear = hoaCaiRule(yearZhi);
	zhis.forEach((z, i) => {
		if (z === hcDay || z === hcYear) stars[keys[i]].push("Hoa Cái");
	});

	// 5. Đào Hoa (Chi Ngày hoặc Chi Năm)
	const daoHoaRule = (zhi: string) => {
		if (["Dần", "Ngọ", "Tuất"].includes(zhi)) return "Mão";
		if (["Thân", "Tý", "Thìn"].includes(zhi)) return "Dậu";
		if (["Tỵ", "Dậu", "Sửu"].includes(zhi)) return "Tý";
		if (["Hợi", "Mão", "Mùi"].includes(zhi)) return "Ngọ";
		return "";
	};
	const dhDay = daoHoaRule(dayZhi);
	const dhYear = daoHoaRule(yearZhi);
	zhis.forEach((z, i) => {
		if (z === dhDay || z === dhYear) stars[keys[i]].push("Đào Hoa");
	});

	// 6. Kiếp Sát
	const kietSatRule = (zhi: string) => {
		if (["Dần", "Ngọ", "Tuất"].includes(zhi)) return "Hợi";
		if (["Thân", "Tý", "Thìn"].includes(zhi)) return "Tỵ";
		if (["Hợi", "Mão", "Mùi"].includes(zhi)) return "Thân";
		if (["Tỵ", "Dậu", "Sửu"].includes(zhi)) return "Dần";
		return "";
	};
	const ksDay = kietSatRule(dayZhi);
	const ksYear = kietSatRule(yearZhi);
	zhis.forEach((z, i) => {
		if (z === ksDay || z === ksYear) stars[keys[i]].push("Kiếp Sát");
	});

	// 7. Không Vong (Nhật Trụ tuần)
	const dayIndex = GANS.indexOf(dayGan);
	const dayZhiIndex = ZHIS.indexOf(dayZhi);
	const kvStart = (dayZhiIndex - dayIndex + 12) % 12;
	const kv1 = ZHIS[(kvStart + 10) % 12];
	const kv2 = ZHIS[(kvStart + 11) % 12];
	zhis.forEach((z, i) => {
		if (z === kv1 || z === kv2) stars[keys[i]].push("Không Vong");
	});

	// 8. Thái Tuế (An tại Chi Năm và bất kỳ trụ nào có Chi trùng với Chi Năm)
	zhis.forEach((z, i) => {
		if (z === yearZhi) stars[keys[i]].push("Thái Tuế");
	});

	// Văn Xương / Học Sỹ
	const vanXuongMap: Record<string, string> = {
		Giáp: "Tỵ",
		Ất: "Ngọ",
		Bính: "Thân",
		Đinh: "Dậu",
		Mậu: "Thân",
		Kỷ: "Dậu",
		Canh: "Hợi",
		Tân: "Tý",
		Nhâm: "Dần",
		Quý: "Mão",
	};
	zhis.forEach((z, i) => {
		if (z === vanXuongMap[dayGan]) stars[keys[i]].push("Văn Xương");
		if (z === vanXuongMap[yearGan]) stars[keys[i]].push("Học Sỹ");
	});

	// Tuế Lộc / Lộc Thần
	const locThanMap: Record<string, string> = {
		Giáp: "Dần",
		Ất: "Mão",
		Bính: "Tỵ",
		Đinh: "Ngọ",
		Mậu: "Tỵ",
		Kỷ: "Ngọ",
		Canh: "Thân",
		Tân: "Dậu",
		Nhâm: "Hợi",
		Quý: "Tý",
	};
	zhis.forEach((z, i) => {
		if (z === locThanMap[dayGan]) stars[keys[i]].push("Lộc Thần");
		if (z === locThanMap[yearGan]) stars[keys[i]].push("Tuế Lộc");
	});

	// Hồng Loan
	const hongLoanMap: Record<string, string> = {
		Tý: "Mão",
		Sửu: "Dần",
		Dần: "Sửu",
		Mão: "Tý",
		Thìn: "Hợi",
		Tỵ: "Tuất",
		Ngọ: "Dậu",
		Mùi: "Thân",
		Thân: "Mùi",
		Dậu: "Ngọ",
		Tuất: "Tỵ",
		Hợi: "Thìn",
	};
	zhis.forEach((z, i) => {
		if (z === hongLoanMap[yearZhi]) stars[keys[i]].push("Hồng Loan");
	});

	// Cô Thần - Quả Tú
	const coThanMap: Record<string, string> = {
		Dần: "Tỵ",
		Mão: "Tỵ",
		Thìn: "Tỵ",
		Tỵ: "Thân",
		Ngọ: "Thân",
		Mùi: "Thân",
		Thân: "Hợi",
		Dậu: "Hợi",
		Tuất: "Hợi",
		Hợi: "Dần",
		Tý: "Dần",
		Sửu: "Dần",
	};
	const quaTuMap: Record<string, string> = {
		Dần: "Sửu",
		Mão: "Sửu",
		Thìn: "Sửu",
		Tỵ: "Thìn",
		Ngọ: "Thìn",
		Mùi: "Thìn",
		Thân: "Mùi",
		Dậu: "Mùi",
		Tuất: "Mùi",
		Hợi: "Tuất",
		Tý: "Tuất",
		Sửu: "Tuất",
	};
	zhis.forEach((z, i) => {
		if (z === coThanMap[yearZhi]) stars[keys[i]].push("Cô Thần");
		if (z === quaTuMap[yearZhi]) stars[keys[i]].push("Quả Tú");
	});

	// Tướng Tinh
	const tuongTinhTable: Record<string, string> = {
		Dần: "Ngọ",
		Ngọ: "Ngọ",
		Tuất: "Ngọ",
		Thân: "Tý",
		Tý: "Tý",
		Thìn: "Tý",
		Hợi: "Mão",
		Mão: "Mão",
		Mùi: "Mão",
		Tỵ: "Dậu",
		Dậu: "Dậu",
		Sửu: "Dậu",
	};
	const ttDay = tuongTinhTable[dayZhi];
	const ttYear = tuongTinhTable[yearZhi];
	zhis.forEach((z, i) => {
		if (z === ttDay || z === ttYear) stars[keys[i]].push("Tướng Tinh");
	});

	// Quan Phù (Vòng Thái Tuế - vị trí thứ 5)
	const yearZhiIdx = ZHIS.indexOf(yearZhi);
	zhis.forEach((z, i) => {
		const zIdx = ZHIS.indexOf(z);
		const diff = (zIdx - yearZhiIdx + 12) % 12;
		if (diff === 4) stars[keys[i]].push("Quan Phù");
	});

	// Dịch Mã (Standard)
	const dichMaRule = (zhi: string) => {
		if (["Dần", "Ngọ", "Tuất"].includes(zhi)) return "Thân";
		if (["Thân", "Tý", "Thìn"].includes(zhi)) return "Dần";
		if (["Hợi", "Mão", "Mùi"].includes(zhi)) return "Tỵ";
		if (["Tỵ", "Dậu", "Sửu"].includes(zhi)) return "Hợi";
		return "";
	};
	const dmDay = dichMaRule(dayZhi);
	const dmYear = dichMaRule(yearZhi);
	zhis.forEach((z, i) => {
		if (z === dmDay || z === dmYear) stars[keys[i]].push("Dịch Mã");
	});

	return stars;
}

const getPhiCung = (starStr: string) => {
	const firstChar = starStr.charAt(0);
	return NINE_STAR_MAP[firstChar] || starStr;
};

const getMang = (nayinStr: string) => {
	const vietName = NAYIN_MAP[nayinStr] || nayinStr;
	if (vietName.endsWith("Kim")) return "Kim";
	if (vietName.endsWith("Mộc")) return "Mộc";
	if (vietName.endsWith("Thủy")) return "Thủy";
	if (vietName.endsWith("Hỏa")) return "Hỏa";
	if (vietName.endsWith("Thổ")) return "Thổ";
	return vietName;
};

const formatPhiCung = (numStr: string, gender?: "male" | "female") => {
	const num = parseInt(numStr);
	if (isNaN(num)) return numStr;

	const map: Record<number, string> = {
		1: "Khảm",
		2: "Khôn",
		3: "Chấn",
		4: "Tốn",
		6: "Càn",
		7: "Đoài",
		8: "Cấn",
		9: "Ly",
	};

	if (num === 5) {
		if (gender === "male") return "Khôn";
		if (gender === "female") return "Cấn";
		return "Khôn/Cấn";
	}

	return map[num] || numStr;
};

const getSinhCungTrigram = (canIndex: number, chiIndex: number): string => {
	// Map of Giáp Chi Index -> { startNum, fallbackTrigram }
	const giapMap: Record<number, { start: number; fallback: string }> = {
		0: { start: 3, fallback: "Khảm" }, // Giáp Tý
		10: { start: 6, fallback: "Ly" }, // Giáp Tuất
		8: { start: 2, fallback: "Chấn" }, // Giáp Thân
		6: { start: 9, fallback: "Cấn" }, // Giáp Ngọ
		4: { start: 4, fallback: "Đoài" }, // Giáp Thìn
		2: { start: 8, fallback: "Khôn" }, // Giáp Dần
	};

	const giapChiIndex = (chiIndex - canIndex + 12) % 12;
	const giapInfo = giapMap[giapChiIndex];

	if (!giapInfo) return "";

	let targetNum = (giapInfo.start + canIndex) % 9;
	if (targetNum === 0) targetNum = 9;

	if (targetNum === 5) {
		return giapInfo.fallback;
	}

	const standardTrigramMap: Record<number, string> = {
		1: "Khảm",
		2: "Khôn",
		3: "Chấn",
		4: "Tốn",
		6: "Càn",
		7: "Đoài",
		8: "Cấn",
		9: "Ly",
	};

	return standardTrigramMap[targetNum] || "";
};

const JIE_QI_MAP: Record<string, string> = {
	立春: "Lập Xuân",
	雨水: "Vũ Thủy",
	惊蛰: "Kinh Trập",
	春分: "Xuân Phân",
	清明: "Thanh Minh",
	谷雨: "Cốc Vũ",
	立夏: "Lập Hạ",
	小满: "Tiểu Mãn",
	芒种: "Mang Chủng",
	夏至: "Hạ Chí",
	小暑: "Tiểu Thử",
	大暑: "Đại Thử",
	立秋: "Lập Thu",
	处暑: "Xử Thử",
	白露: "Bạch Lộ",
	秋分: "Thu Phân",
	寒露: "Hàn Lộ",
	霜降: "Sương Giáng",
	立冬: "Lập Đông",
	小雪: "Tiểu Tuyết",
	大雪: "Đại Tuyết",
	冬至: "Đông Chí",
	小寒: "Tiểu Hàn",
	大寒: "Đại Hàn",
};

const DAY_PHI_CUNG_CONFIG: Record<string, { start: number; dir: 1 | -1 }> = {
	冬至: { start: 1, dir: 1 },
	小寒: { start: 1, dir: 1 },
	大寒: { start: 1, dir: 1 },
	立春: { start: 1, dir: 1 },
	雨水: { start: 7, dir: 1 },
	惊蛰: { start: 7, dir: 1 },
	春分: { start: 7, dir: 1 },
	清明: { start: 7, dir: 1 },
	谷雨: { start: 4, dir: 1 },
	立夏: { start: 4, dir: 1 },
	小满: { start: 4, dir: 1 },
	芒种: { start: 4, dir: 1 },
	夏至: { start: 9, dir: -1 },
	小暑: { start: 9, dir: -1 },
	大暑: { start: 9, dir: -1 },
	立秋: { start: 9, dir: -1 },
	处暑: { start: 3, dir: -1 },
	白露: { start: 3, dir: -1 },
	秋分: { start: 3, dir: -1 },
	寒露: { start: 3, dir: -1 },
	霜降: { start: 6, dir: -1 },
	立冬: { start: 6, dir: -1 },
	小雪: { start: 6, dir: -1 },
	大雪: { start: 6, dir: -1 },
};

const getCustomDayPhiCung = (lunar: any) => {
	const jieQi = lunar.getPrevJieQi(true).getName();
	const dayIndex = LunarUtil.getJiaZiIndex(lunar.getDayInGanZhi());
	const config = DAY_PHI_CUNG_CONFIG[jieQi];
	if (!config) return "";

	let starNum;
	if (config.dir === 1) {
		starNum = ((config.start - 1 + dayIndex) % 9) + 1;
	} else {
		starNum = ((config.start - 1 - (dayIndex % 9) + 9) % 9) + 1;
	}

	return starNum.toString();
};

const getCustomMonthPhiCung = (lunar: any) => {
	const yearZhi = lunar.getYearZhi();
	const lunarMonth = Math.abs(lunar.getMonth());

	let startStar = 0;
	// Tý (子), Ngọ (午), Mão (卯), Dậu (酉)
	if (["子", "午", "卯", "酉", "Tý", "Ngọ", "Mão", "Dậu"].includes(yearZhi))
		startStar = 8;
	// Thìn (辰), Tuất (戌), Sửu (丑), Mùi (未)
	else if (
		["辰", "戌", "丑", "未", "Thìn", "Tuất", "Sửu", "Mùi"].includes(yearZhi)
	)
		startStar = 5;
	// Dần (寅), Thân (申), Tỵ (巳), Hợi (亥)
	else if (
		["寅", "申", "巳", "亥", "Dần", "Thân", "Tỵ", "Hợi"].includes(yearZhi)
	)
		startStar = 2;

	let starNum = startStar - (lunarMonth - 1);
	while (starNum <= 0) starNum += 9;
	while (starNum > 9) starNum -= 9;

	return starNum.toString();
};

function getLunarYearGanZhi(lunarYear: number): string {
	const yearCanIndex = (lunarYear - 4) % 10;
	const normalizedYearCanIndex =
		yearCanIndex < 0 ? yearCanIndex + 10 : yearCanIndex;
	const yearChiIndex = (lunarYear - 4) % 12;
	const normalizedYearChiIndex =
		yearChiIndex < 0 ? yearChiIndex + 12 : yearChiIndex;

	return `${GANS[normalizedYearCanIndex]} ${ZHIS[normalizedYearChiIndex]}`;
}

function getLunarMonthGanZhi(lunarYear: number, lunarMonth: number): string {
	const yearCanIndex = (lunarYear - 4) % 10;
	const normalizedYearCanIndex =
		yearCanIndex < 0 ? yearCanIndex + 10 : yearCanIndex;

	const month1CanIndex = ((normalizedYearCanIndex % 5) * 2 + 2) % 10;
	const monthCanIndex = (month1CanIndex + lunarMonth - 1) % 10;
	const monthChiIndex = (lunarMonth + 1) % 12;

	return `${GANS[monthCanIndex]} ${ZHIS[monthChiIndex]}`;
}

export const renderColoredCanChi = (text: string | undefined) => {
	if (!text) return null;
	const parts = text.split(" ");
	return (
		<div className="flex justify-center gap-1">
			{parts.map((part, i) => {
				const info = GAN_INFO[part] || ZHI_INFO[part];
				const color = info ? ELEMENT_COLORS[info.element] : "inherit";
				return (
					<span key={i} style={{ color }}>
						{part}
					</span>
				);
			})}
		</div>
	);
};

const translateGanZhi = (text: string) => {
	const map: Record<string, string> = {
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
	return text
		.split("")
		.map((char) => map[char] || char)
		.join(" ");
};

const TRIGRAMS: Record<number, string> = {
	0: "Càn",
	1: "Đoài",
	2: "Ly",
	3: "Chấn",
	4: "Tốn",
	5: "Khảm",
	6: "Cấn",
	7: "Khôn",
};

const TRIGRAM_STEMS: Record<number, string> = {
	0: "Giáp",
	1: "Đinh",
	2: "Kỷ",
	3: "Canh",
	4: "Tân",
	5: "Mậu",
	6: "Bính",
	7: "Ất",
};

const TRIGRAM_LINES = {
	0: {
		lower: [
			{ chi: "Tý", element: "Thủy" },
			{ chi: "Dần", element: "Mộc" },
			{ chi: "Thìn", element: "Thổ" },
		],
		upper: [
			{ chi: "Ngọ", element: "Hỏa" },
			{ chi: "Thân", element: "Kim" },
			{ chi: "Tuất", element: "Thổ" },
		],
		binary: [1, 1, 1],
	},
	1: {
		lower: [
			{ chi: "Tỵ", element: "Hỏa" },
			{ chi: "Mão", element: "Mộc" },
			{ chi: "Sửu", element: "Thổ" },
		],
		upper: [
			{ chi: "Hợi", element: "Thủy" },
			{ chi: "Dậu", element: "Kim" },
			{ chi: "Mùi", element: "Thổ" },
		],
		binary: [1, 1, 0],
	},
	2: {
		lower: [
			{ chi: "Mão", element: "Mộc" },
			{ chi: "Sửu", element: "Thổ" },
			{ chi: "Hợi", element: "Thủy" },
		],
		upper: [
			{ chi: "Dậu", element: "Kim" },
			{ chi: "Mùi", element: "Thổ" },
			{ chi: "Tỵ", element: "Hỏa" },
		],
		binary: [1, 0, 1],
	},
	3: {
		lower: [
			{ chi: "Ngọ", element: "Hỏa" },
			{ chi: "Thân", element: "Kim" },
			{ chi: "Tuất", element: "Thổ" },
		],
		upper: [
			{ chi: "Tý", element: "Thủy" },
			{ chi: "Dần", element: "Mộc" },
			{ chi: "Thìn", element: "Thổ" },
		],
		binary: [1, 0, 0],
	},
	4: {
		lower: [
			{ chi: "Sửu", element: "Thổ" },
			{ chi: "Hợi", element: "Thủy" },
			{ chi: "Dậu", element: "Kim" },
		],
		upper: [
			{ chi: "Mùi", element: "Thổ" },
			{ chi: "Tỵ", element: "Hỏa" },
			{ chi: "Mão", element: "Mộc" },
		],
		binary: [0, 1, 1],
	},
	5: {
		lower: [
			{ chi: "Dần", element: "Mộc" },
			{ chi: "Thìn", element: "Thổ" },
			{ chi: "Ngọ", element: "Hỏa" },
		],
		upper: [
			{ chi: "Thân", element: "Kim" },
			{ chi: "Tuất", element: "Thổ" },
			{ chi: "Tý", element: "Thủy" },
		],
		binary: [0, 1, 0],
	},
	6: {
		lower: [
			{ chi: "Thìn", element: "Thổ" },
			{ chi: "Ngọ", element: "Hỏa" },
			{ chi: "Thân", element: "Kim" },
		],
		upper: [
			{ chi: "Tuất", element: "Thổ" },
			{ chi: "Tý", element: "Thủy" },
			{ chi: "Dần", element: "Mộc" },
		],
		binary: [0, 0, 1],
	},
	7: {
		lower: [
			{ chi: "Mùi", element: "Thổ" },
			{ chi: "Tỵ", element: "Hỏa" },
			{ chi: "Mão", element: "Mộc" },
		],
		upper: [
			{ chi: "Sửu", element: "Thổ" },
			{ chi: "Hợi", element: "Thủy" },
			{ chi: "Dậu", element: "Kim" },
		],
		binary: [0, 0, 0],
	},
};

const HEXAGRAM_NAMES: Record<string, string> = {
	"0,0": "Bát Thuần Càn",
	"0,1": "Thiên Trạch Lý",
	"0,2": "Thiên Hỏa Đồng Nhân",
	"0,3": "Thiên Lôi Vô Vọng",
	"0,4": "Thiên Phong Cấu",
	"0,5": "Thiên Thủy Tụng",
	"0,6": "Thiên Sơn Độn",
	"0,7": "Thiên Địa Bĩ",
	"1,0": "Trạch Thiên Quải",
	"1,1": "Bát Thuần Đoài",
	"1,2": "Trạch Hỏa Cách",
	"1,3": "Trạch Lôi Tùy",
	"1,4": "Trạch Phong Đại Quá",
	"1,5": "Trạch Thủy Khốn",
	"1,6": "Trạch Sơn Hàm",
	"1,7": "Trạch Địa Tụy",
	"2,0": "Hỏa Thiên Đại Hữu",
	"2,1": "Hỏa Trạch Khuê",
	"2,2": "Bát Thuần Ly",
	"2,3": "Hỏa Lôi Phệ Hạp",
	"2,4": "Hỏa Phong Đỉnh",
	"2,5": "Hỏa Thủy Vị Tế",
	"2,6": "Hỏa Sơn Lữ",
	"2,7": "Hỏa Địa Tấn",
	"3,0": "Lôi Thiên Đại Tráng",
	"3,1": "Lôi Trạch Quy Muội",
	"3,2": "Lôi Hỏa Phong",
	"3,3": "Bát Thuần Chấn",
	"3,4": "Lôi Phong Hằng",
	"3,5": "Lôi Thủy Giải",
	"3,6": "Lôi Sơn Tiểu Quá",
	"3,7": "Lôi Địa Dự",
	"4,0": "Phong Thiên Tiểu Súc",
	"4,1": "Phong Trạch Trung Phu",
	"4,2": "Phong Hỏa Gia Nhân",
	"4,3": "Phong Lôi Ích",
	"4,4": "Bát Thuần Tốn",
	"4,5": "Phong Thủy Hoán",
	"4,6": "Phong Sơn Tiệm",
	"4,7": "Phong Địa Quan",
	"5,0": "Thủy Thiên Nhu",
	"5,1": "Thủy Trạch Tiết",
	"5,2": "Thủy Hỏa Ký Tế",
	"5,3": "Thủy Lôi Truân",
	"5,4": "Thủy Phong Tỉnh",
	"5,5": "Bát Thuần Khảm",
	"5,6": "Thủy Sơn Kiển",
	"5,7": "Thủy Địa Tỷ",
	"6,0": "Sơn Thiên Đại Súc",
	"6,1": "Sơn Trạch Tổn",
	"6,2": "Sơn Hỏa Bí",
	"6,3": "Sơn Lôi Di",
	"6,4": "Sơn Phong Cổ",
	"6,5": "Sơn Thủy Mông",
	"6,6": "Bát Thuần Cấn",
	"6,7": "Sơn Địa Bác",
	"7,0": "Địa Thiên Thái",
	"7,1": "Địa Trạch Lâm",
	"7,2": "Địa Hỏa Minh Di",
	"7,3": "Địa Lôi Phục",
	"7,4": "Địa Phong Thăng",
	"7,5": "Địa Thủy Sư",
	"7,6": "Địa Sơn Khiêm",
	"7,7": "Bát Thuần Khôn",
};

const PALACES = [
	{
		palace: 0,
		element: "Kim",
		hexagrams: [
			[0, 0],
			[0, 4],
			[0, 6],
			[0, 7],
			[4, 7],
			[6, 7],
			[2, 7],
			[2, 0],
		],
	},
	{
		palace: 1,
		element: "Kim",
		hexagrams: [
			[1, 1],
			[1, 5],
			[1, 7],
			[1, 6],
			[5, 6],
			[7, 6],
			[3, 6],
			[3, 1],
		],
	},
	{
		palace: 2,
		element: "Hỏa",
		hexagrams: [
			[2, 2],
			[2, 6],
			[2, 4],
			[2, 5],
			[6, 5],
			[4, 5],
			[0, 5],
			[0, 2],
		],
	},
	{
		palace: 3,
		element: "Mộc",
		hexagrams: [
			[3, 3],
			[3, 7],
			[3, 5],
			[3, 4],
			[7, 4],
			[5, 4],
			[1, 4],
			[1, 3],
		],
	},
	{
		palace: 4,
		element: "Mộc",
		hexagrams: [
			[4, 4],
			[4, 0],
			[4, 2],
			[4, 3],
			[0, 3],
			[2, 3],
			[6, 3],
			[6, 4],
		],
	},
	{
		palace: 5,
		element: "Thủy",
		hexagrams: [
			[5, 5],
			[5, 1],
			[5, 3],
			[5, 2],
			[1, 2],
			[3, 2],
			[7, 2],
			[7, 5],
		],
	},
	{
		palace: 6,
		element: "Thổ",
		hexagrams: [
			[6, 6],
			[6, 2],
			[6, 0],
			[6, 1],
			[2, 1],
			[0, 1],
			[4, 1],
			[4, 6],
		],
	},
	{
		palace: 7,
		element: "Thổ",
		hexagrams: [
			[7, 7],
			[7, 3],
			[7, 1],
			[7, 0],
			[3, 0],
			[1, 0],
			[5, 0],
			[5, 7],
		],
	},
];

const THE_UNG_MAP = [
	{ the: 6, ung: 3 },
	{ the: 1, ung: 4 },
	{ the: 2, ung: 5 },
	{ the: 3, ung: 6 },
	{ the: 4, ung: 1 },
	{ the: 5, ung: 2 },
	{ the: 4, ung: 1 },
	{ the: 3, ung: 6 },
];

const LUC_THU = ["T.long", "C.tước", "C.trần", "Đ.xà", "B.hổ", "H.vũ"];

const TRIGRAM_ELEMENTS_SIMPLE: Record<string, string> = {
	Khảm: "Thủy",
	Khôn: "Thổ",
	Chấn: "Mộc",
	Tốn: "Mộc",
	Càn: "Kim",
	Đoài: "Kim",
	Cấn: "Thổ",
	Ly: "Hỏa",
};

const TRUONG_SINH_STAGES_ALL = [
	"Trường sinh",
	"Mộc dục",
	"Quan đới",
	"Lâm quan",
	"Đế vượng",
	"Suy",
	"Bệnh",
	"Tử",
	"Mộ",
	"Tuyệt",
	"Thai",
	"Dưỡng",
];

function getPalaceInfo(upper: number, lower: number) {
	for (const p of PALACES) {
		const hexIndex = p.hexagrams.findIndex(
			(h) => h[0] === upper && h[1] === lower,
		);
		if (hexIndex !== -1) {
			return {
				palace: p.palace,
				palaceElement: p.element,
				theLine: THE_UNG_MAP[hexIndex].the,
				ungLine: THE_UNG_MAP[hexIndex].ung,
			};
		}
	}
	return { palace: -1, palaceElement: "", theLine: 0, ungLine: 0 };
}

function getLucThuStartIndex(dayChi: string) {
	switch (dayChi) {
		case "Dần":
		case "Mão":
			return 0;
		case "Tỵ":
		case "Ngọ":
			return 1;
		case "Thìn":
		case "Tuất":
			return 2;
		case "Sửu":
		case "Mùi":
			return 3;
		case "Thân":
		case "Dậu":
			return 4;
		case "Hợi":
		case "Tý":
			return 5;
		default:
			return 0;
	}
}

function getLucThan(lineElement: string, palaceElement: string) {
	if (lineElement === palaceElement) return "HĐ";
	const sinh: Record<string, string> = {
		Kim: "Thủy",
		Thủy: "Mộc",
		Mộc: "Hỏa",
		Hỏa: "Thổ",
		Thổ: "Kim",
	};
	const khac: Record<string, string> = {
		Kim: "Mộc",
		Mộc: "Thổ",
		Thổ: "Thủy",
		Thủy: "Hỏa",
		Hỏa: "Kim",
	};
	if (sinh[lineElement] === palaceElement) return "Phụ";
	if (sinh[palaceElement] === lineElement) return "Tử";
	if (khac[lineElement] === palaceElement) return "QQ";
	if (khac[palaceElement] === lineElement) return "Tài";
	return "";
}

function SmallTrigramIcon({
	trigramIndex,
	color = "black",
}: {
	trigramIndex: number;
	color?: string;
}) {
	const data = TRIGRAM_LINES[trigramIndex as keyof typeof TRIGRAM_LINES];
	if (!data) return null;

	return (
		<div className="flex flex-col gap-0.5 w-[14px] sm:w-[18px] md:w-[24px] opacity-80 my-1">
			{[...data.binary].reverse().map((isYang, i) => (
				<div key={i} className="h-[2px] sm:h-[3px] w-full flex justify-center">
					{isYang ? (
						<div
							className="h-full w-full"
							style={{ backgroundColor: color }}
						></div>
					) : (
						<div className="h-full w-full flex justify-between">
							<div
								className="h-full w-[40%]"
								style={{ backgroundColor: color }}
							></div>
							<div
								className="h-full w-[40%]"
								style={{ backgroundColor: color }}
							></div>
						</div>
					)}
				</div>
			))}
		</div>
	);
}

function HexagramDisplay({
	upper,
	lower,
	title,
	interactive = false,
	toggledLines = new Set(),
	onLineClick,
	dayChi,
	forcedPalaceElement,
	changingLine,
	movingLines,
	withLucThuSpace = false,
	isChangedView = false,
	narrowWidth = false,
	showStems,
}: {
	upper: number;
	lower: number;
	title?: string;
	interactive?: boolean;
	toggledLines?: Set<number>;
	onLineClick?: (lineNum: number) => void;
	dayChi?: string;
	forcedPalaceElement?: string;
	changingLine?: number;
	movingLines?: Set<number>;
	withLucThuSpace?: boolean;
	isChangedView?: boolean;
	palaceUpper?: number;
	palaceLower?: number;
	narrowWidth?: boolean;
	showStems?: boolean;
}) {
	const upperData = TRIGRAM_LINES[upper as keyof typeof TRIGRAM_LINES];
	const lowerData = TRIGRAM_LINES[lower as keyof typeof TRIGRAM_LINES];

	if (!upperData || !lowerData) return null;

	const palaceInfo = getPalaceInfo(upper, lower);
	const palaceElement = forcedPalaceElement || palaceInfo.palaceElement;
	const theLine = palaceInfo.theLine;
	const ungLine = palaceInfo.ungLine;

	const lines = [
		...lowerData.lower.map((l, i) => ({
			...l,
			isYang: lowerData.binary[i] === 1,
			lineNum: i + 1,
		})),
		...upperData.upper.map((l, i) => ({
			...l,
			isYang: upperData.binary[i] === 1,
			lineNum: i + 4,
		})),
	];

	const hexagramName = HEXAGRAM_NAMES[`${upper},${lower}`] || "";
	const palaceName =
		palaceInfo.palace !== -1
			? TRIGRAMS[palaceInfo.palace as keyof typeof TRIGRAMS]
			: "";
	const is5Cols = !!dayChi || withLucThuSpace;

	let gridColsClasses = "";
	if (isChangedView) {
		gridColsClasses = "grid-cols-[0px_8px_36px_36px_42px] sm:grid-cols-[0px_10px_48px_40px_48px] md:grid-cols-[0px_12px_60px_46px_60px] lg:grid-cols-[0px_14px_72px_54px_72px]";
	} else if (is5Cols) {
		gridColsClasses = "grid-cols-[28px_12px_36px_36px_42px_42px] sm:grid-cols-[32px_16px_48px_40px_48px_48px] md:grid-cols-[38px_20px_60px_50px_58px_60px] lg:grid-cols-[44px_24px_72px_60px_68px_72px]";
	} else {
		gridColsClasses = "grid-cols-[28px_12px_36px_42px_42px] sm:grid-cols-[32px_16px_48px_48px_48px] md:grid-cols-[38px_20px_60px_58px_60px] lg:grid-cols-[44px_24px_72px_68px_72px]";
	}
	const showLucThu = is5Cols && !isChangedView;

	const presentLucThanSet = new Set(lines.map(line => getLucThan(line.element, palaceElement)));
	const allPossibleLucThan: Array<"HĐ" | "Phụ" | "Tử" | "QQ" | "Tài"> = ["HĐ", "Phụ", "Tử", "QQ", "Tài"];
	const missingLucThan = allPossibleLucThan.filter(lt => !presentLucThanSet.has(lt) && lt !== "HĐ");
	
	const phucThanMap: Record<number, {lucThan: string, chi: string, element: string}> = {};
	if (missingLucThan.length > 0 && palaceInfo.palace !== -1 && !isChangedView) {
		const baseUpperData = TRIGRAM_LINES[palaceInfo.palace as keyof typeof TRIGRAM_LINES];
		const baseLowerData = TRIGRAM_LINES[palaceInfo.palace as keyof typeof TRIGRAM_LINES];
		const baseLines = [
			...baseLowerData.lower.map((l, i) => ({...l, lineNum: i + 1})),
			...baseUpperData.upper.map((l, i) => ({...l, lineNum: i + 4})),
		];
		
		for (const m of missingLucThan) {
			const foundLine = baseLines.find(l => getLucThan(l.element, palaceElement) === m);
			if (foundLine) {
				phucThanMap[foundLine.lineNum] = {
					lucThan: m,
					chi: foundLine.chi,
					element: foundLine.element,
				};
			}
		}
	}

	const wrapperClass = narrowWidth 
		? `flex flex-col gap-0 mt-1 p-0.5 sm:p-1 md:p-1.5 lg:p-2 bg-[#F2F2EB] border border-gray-200 rounded-lg shadow-sm h-full flex-shrink basis-0 w-full ${isChangedView ? "flex-[2] min-w-[90px] max-w-[110px] sm:max-w-[130px] md:max-w-[150px]" : "flex-[3] min-w-[150px] max-w-[180px] sm:max-w-[210px] md:max-w-[240px]"}`
		: `flex flex-col gap-0 mt-1 p-0.5 sm:p-1 md:p-1.5 lg:p-2 bg-[#F2F2EB] border border-gray-200 rounded-lg shadow-sm h-full flex-shrink basis-0 w-full ${isChangedView ? "flex-[2] max-w-[150px] sm:max-w-[180px] md:max-w-[200px] lg:max-w-[230px] min-w-[110px] sm:min-w-[135px]" : "flex-[3] max-w-[240px] sm:max-w-[280px] md:max-w-[320px] lg:max-w-[360px] min-w-[180px] sm:min-w-[220px]"}`;

	return (
		<div
			className={wrapperClass}
		>
			<div className="flex flex-col items-center justify-center w-full mb-0.5 sm:mb-1 md:mb-1.5 px-0.5 text-center shrink-0">
				{title && (
					<div className="text-gray-400 text-[6.5px] sm:text-[7.5px] md:text-[9px] lg:text-[11px] uppercase tracking-tighter mb-0 font-bold">
						{title}
					</div>
				)}
				<div className="text-amber-600 font-bold text-[11px] sm:text-[12.5px] md:text-[16px] lg:text-[18px] uppercase tracking-tight leading-tight line-clamp-1">
					{hexagramName}
				</div>
			</div>
			<div className="flex-1 flex flex-row w-full items-stretch mb-0.5">
				<div className="flex-1 flex flex-col justify-end w-full gap-[6px] sm:gap-[10px] lg:gap-[14px] px-0.5">
					{[...lines].reverse().map((line) => {
						const rawLucThan = getLucThan(line.element, palaceElement);
						const lucThan = rawLucThan === "Phụ" ? "PM" : rawLucThan;
						const phucThanRecord = phucThanMap[line.lineNum];
						const displayPhucThanLucThan = phucThanRecord?.lucThan === "Phụ" ? "PM" : phucThanRecord?.lucThan;
						
						const lucThuStartIndex = dayChi ? getLucThuStartIndex(dayChi) : 0;
						const lucThu = dayChi
							? LUC_THU[(lucThuStartIndex + line.lineNum - 1) % 6]
							: "";
						const isThe = line.lineNum === theLine;
						const isUng = line.lineNum === ungLine;
						const isFlipped = toggledLines && toggledLines.has(line.lineNum);
						const isBaseChanging =
							line.lineNum === changingLine ||
							(movingLines && movingLines.has(line.lineNum));

						let bgColor = "bg-slate-800";
						const ringClass = "";
						let shadowClass = "";

						const effectivelyFlipped =
							toggledLines && toggledLines.has(line.lineNum);

						if (isBaseChanging && effectivelyFlipped) {
							bgColor = "bg-red-500";
							shadowClass = "shadow-[0_0_5px_rgba(239,68,68,0.5)]";
						} else if (!isBaseChanging && effectivelyFlipped) {
							bgColor = "bg-blue-500";
							shadowClass = "shadow-[0_0_5px_rgba(59,130,246,0.5)]";
						} else if (isBaseChanging && !effectivelyFlipped) {
							bgColor = "bg-red-500";
							shadowClass = "shadow-[0_0_5px_rgba(239,68,68,0.5)]";
						} else {
							bgColor = "bg-slate-800";
						}

						return (
							<div
								key={line.lineNum}
								className={`grid justify-center ${gridColsClasses} gap-0.5 sm:gap-1.5 items-center transition-all ${interactive ? "cursor-pointer hover:bg-gray-50 rounded-sm" : ""}`}
								onClick={() =>
									interactive && onLineClick && onLineClick(line.lineNum)
								}
							>
								<div className="flex items-center justify-center relative w-full h-full">
									{showStems && !isChangedView && line.lineNum === 5 && (
										<span className="text-[#B71C1C] font-black text-[11px] sm:text-[12px] md:text-[14px] lg:text-[16px] leading-none">
											{TRIGRAM_STEMS[upper]}
										</span>
									)}
									{showStems && !isChangedView && line.lineNum === 2 && (
										<span className="text-[#1565C0] font-black text-[11px] sm:text-[12px] md:text-[14px] lg:text-[16px] leading-none">
											{TRIGRAM_STEMS[lower]}
										</span>
									)}
									{showStems && !isChangedView &&
										palaceInfo.palace !== -1 &&
										line.lineNum === 4 && (
											<div className="absolute top-[100%] mt-[3px] sm:mt-[5px] lg:mt-[7px] z-10 scale-[1.2] sm:scale-[1.4] md:scale-[1.5] left-[50%] -translate-x-1/2 -translate-y-1/2">
												<SmallTrigramIcon trigramIndex={palaceInfo.palace} />
											</div>
										)}
								</div>
								<div className="text-right text-[7.5px] sm:text-[8px] md:text-[10px] lg:text-[12px] font-black text-red-600 leading-none">
									{isThe ? "T" : isUng ? "Ư" : ""}
								</div>
								<div
									className={`flex justify-center w-full px-0.5 relative ${!isChangedView ? ringClass : ""}`}
								>
									{line.isYang ? (
										<div
											className={`h-1.5 sm:h-2 md:h-2.5 lg:h-3 w-full transition-all ${bgColor} ${shadowClass}`}
										></div>
									) : (
										<div className="h-1.5 sm:h-2 md:h-2.5 lg:h-3 w-full flex justify-between">
											<div
												className={`h-full w-[42%] transition-all ${bgColor} ${shadowClass}`}
											></div>
											<div
												className={`h-full w-[42%] transition-all ${bgColor} ${shadowClass}`}
											></div>
										</div>
									)}
								</div>
								{showLucThu && (
									<div className="w-full flex justify-start whitespace-nowrap pr-0.5 sm:pr-1 md:pr-1.5 text-[8.5px] sm:text-[9.5px] md:text-[11px] lg:text-[13px] font-medium text-blue-500">
										{lucThu}
									</div>
								)}
								<div
									className="text-left whitespace-nowrap text-[11px] sm:text-[12px] md:text-[14px] lg:text-[16px] font-bold flex flex-row items-center gap-1 leading-[1.1] sm:leading-[1.15]"
								>
									<span style={{ color: ELEMENT_COLORS[line.element] }}>{lucThan}</span>
									{phucThanMap[line.lineNum] && (
										<span className="opacity-75 text-[8.5px] sm:text-[9.5px] md:text-[10px] lg:text-[11px]" style={{ color: ELEMENT_COLORS[phucThanMap[line.lineNum].element] }}>
											({displayPhucThanLucThan})
										</span>
									)}
								</div>
								<div
									className="text-left whitespace-nowrap text-[11px] sm:text-[12px] md:text-[14px] lg:text-[16px] font-bold flex flex-row items-center gap-1 leading-[1.1] sm:leading-[1.15]"
								>
									<span style={{ color: ELEMENT_COLORS[line.element] }}>{line.chi}</span>
									{phucThanMap[line.lineNum] && (
										<span className="opacity-75 text-[8.5px] sm:text-[9.5px] md:text-[10px] lg:text-[11px]" style={{ color: ELEMENT_COLORS[phucThanMap[line.lineNum].element] }}>
											({phucThanMap[line.lineNum].chi})
										</span>
									)}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}

const CH_TRUC_MAP: Record<string, string> = {
	建: "Kiến",
	除: "Trừ",
	满: "Mãn",
	平: "Bình",
	定: "Định",
	执: "Chấp",
	破: "Phá",
	危: "Nguy",
	成: "Thành",
	收: "Thâu",
	开: "Khai",
	闭: "Bế",
};

function calculateYearOnlyInfo(year: number, gender?: "male" | "female") {
	try {
		const solar = Solar.fromYmdHms(year, 7, 1, 0, 0, 0);
		const lunar = solar.getLunar();
		const result = {
			lunarYear: year,
			lunarYearName: translateGanZhi(lunar.getYearInGanZhi()),
			yearMang: getMang(lunar.getYearNaYin()),
			yearPhiCung: (() => {
				let star = parseInt(getPhiCung(lunar.getYearNineStar().toString()));
				if (gender === "female") {
					star = (15 - star) % 9;
					if (star === 0) star = 9;
				}
				return formatPhiCung(star.toString(), gender);
			})(),
			yearSinhCung: getSinhCungTrigram(
				lunar.getYearGanIndex(),
				lunar.getYearZhiIndex(),
			),
		};
		return result;
	} catch (e) {
		return null;
	}
}

function calculateLunarInfo(
	year: number,
	month: number,
	day: number,
	hour: number,
	minute: number = 0,
	gender?: "male" | "female",
) {
	if (
		!year ||
		!month ||
		!day ||
		isNaN(hour) ||
		month < 1 ||
		month > 12 ||
		hour < 0 ||
		hour > 23 ||
		isNaN(minute) ||
		minute < 0 ||
		minute > 59
	) {
		return null;
	}

	try {
		const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
		const lunar = solar.getLunar();

		const lunarYear = lunar.getYear();
		const lunarMonth = Math.abs(lunar.getMonth());
		const lunarDay = lunar.getDay();
		const lunarHourIndex = lunar.getTimeZhiIndex() + 1; // 1-12

		const sum = lunarYear + lunarMonth + lunarDay + lunarHourIndex;
		const solarSum = year + month + day + hour + minute;
		let remainder = sum % 8;
		let quotient = Math.floor(sum / 8);
		let finalQuotient = sumDigits(quotient);

		let solarRemainder = solarSum % 8;
		let solarQuotient = Math.floor(solarSum / 8);
		let solarFinalQuotient = sumDigits(solarQuotient);

		const originalRemainder = remainder;
		const originalQuotient = quotient;
		const originalFinalQuotient = finalQuotient;
		const specialSteps = [];

		while (finalQuotient === 8) {
			const tempVal = remainder === 0 ? 9 : remainder * 10;
			const newQuotient = Math.floor(tempVal / 8);
			const newRemainder = tempVal % 8;
			const newFinalQuotient = sumDigits(newQuotient);

			specialSteps.push({
				tempVal,
				oldRemainder: remainder,
				newQuotient,
				newRemainder,
				newFinalQuotient,
			});

			quotient = newQuotient;
			remainder = newRemainder;
			finalQuotient = newFinalQuotient;
		}

		const solarOriginalRemainder = solarRemainder;
		const solarOriginalQuotient = solarQuotient;
		const solarOriginalFinalQuotient = solarFinalQuotient;
		const solarSpecialSteps = [];

		while (solarFinalQuotient === 8) {
			const tempVal = solarRemainder === 0 ? 9 : solarRemainder * 10;
			const newQuotient = Math.floor(tempVal / 8);
			const newRemainder = tempVal % 8;
			const newFinalQuotient = sumDigits(newQuotient);

			solarSpecialSteps.push({
				tempVal,
				oldRemainder: solarRemainder,
				newQuotient,
				newRemainder,
				newFinalQuotient,
			});

			solarQuotient = newQuotient;
			solarRemainder = newRemainder;
			solarFinalQuotient = newFinalQuotient;
		}

		const jieQiName = lunar.getPrevJieQi(true).getName();
		const vietnameseJieQi = JIE_QI_MAP[jieQiName] || jieQiName;

		const changingLine = sum % 6 === 0 ? 6 : sum % 6;
		const solarChangingLine = solarSum % 6 === 0 ? 6 : solarSum % 6;

		// Pillar-based moving lines (Calculated from Lunar values)
		// Rule: year(lunar) % 6, month(lunar) % 6, day(lunar) % 6, hour(chi) % 6, sum(Tổng Âm) % 6. If duplicate, they cancel out.
		const rawPillarLines = [
			lunarYear % 6 || 6,
			lunarMonth % 6 || 6,
			lunarDay % 6 || 6,
			lunarHourIndex % 6 || 6,
			sum % 6 || 6,
		];

		// Cancellation logic: Cancel pairs of identical values (2, 4). Keep odd ones active.
		const lineIndices: Record<number, number[]> = {};
		rawPillarLines.forEach((l, i) => {
			if (!lineIndices[l]) lineIndices[l] = [];
			lineIndices[l].push(i);
		});

		const activePillarLines: number[] = [];
		const cancelledPillarIndices: number[] = [];

		Object.keys(lineIndices).forEach((lStr) => {
			const l = parseInt(lStr);
			const indices = lineIndices[l];
			const cancelCount = Math.floor(indices.length / 2) * 2;

			for (let i = 0; i < cancelCount; i++) {
				cancelledPillarIndices.push(indices[i]);
			}

			if (indices.length % 2 !== 0) {
				activePillarLines.push(l);
			}
		});

		const rawSolarPillarLines = [
			year % 6 || 6,
			month % 6 || 6,
			day % 6 || 6,
			hour % 6 || 6,
			minute % 6 || 6,
			solarSum % 6 || 6,
		];

		const solarLineIndices: Record<number, number[]> = {};
		rawSolarPillarLines.forEach((l, i) => {
			if (!solarLineIndices[l]) solarLineIndices[l] = [];
			solarLineIndices[l].push(i);
		});

		const activeSolarPillarLines: number[] = [];
		const cancelledSolarPillarIndices: number[] = [];

		Object.keys(solarLineIndices).forEach((lStr) => {
			const l = parseInt(lStr);
			const indices = solarLineIndices[l];
			const cancelCount = Math.floor(indices.length / 2) * 2;

			for (let i = 0; i < cancelCount; i++) {
				cancelledSolarPillarIndices.push(indices[i]);
			}

			if (indices.length % 2 !== 0) {
				activeSolarPillarLines.push(l);
			}
		});

		// Phi Cung calculation
		const getYearPhi = () => {
			let star = parseInt(getPhiCung(lunar.getYearNineStar().toString()));
			if (gender === "female") {
				star = (15 - star) % 9;
				if (star === 0) star = 9;
			}
			return star.toString();
		};

		const getMonthPhi = () => {
			return getCustomMonthPhiCung(lunar);
		};

		const getDayPhi = () => {
			return getCustomDayPhiCung(lunar);
		};

		const getHourPhi = () => {
			return getPhiCung(lunar.getTimeNineStar().toString());
		};

		const ec2 = lunar.getEightChar(2);

		return {
			lunar,
			lunarYear,
			lunarMonth,
			lunarDay,
			lunarHourIndex,
			lunarYearZhiIndex: lunar.getYearZhiIndex(),
			lunarYearName: translateGanZhi(ec2.getYear()),
			lunarMonthName: translateGanZhi(ec2.getMonth()),
			lunarDayName: translateGanZhi(ec2.getDay()),
			lunarHourName: translateGanZhi(ec2.getTime()),
			yearPhiCung: formatPhiCung(getYearPhi(), gender),
			yearMang: getMang(lunar.getYearNaYin()),
			yearSinhCung: getSinhCungTrigram(
				lunar.getYearGanIndex(),
				lunar.getYearZhiIndex(),
			),
			monthPhiCung: formatPhiCung(getMonthPhi(), gender),
			monthMang: getMang(lunar.getMonthNaYin()),
			monthSinhCung: getSinhCungTrigram(
				lunar.getMonthGanIndex(),
				lunar.getMonthZhiIndex(),
			),
			dayPhiCung: formatPhiCung(getDayPhi(), gender),
			dayMang: getMang(lunar.getDayNaYin()),
			daySinhCung: getSinhCungTrigram(
				lunar.getDayGanIndex(),
				lunar.getDayZhiIndex(),
			),
			dayTruc: CH_TRUC_MAP[lunar.getZhiXing()] || lunar.getZhiXing(),
			hourPhiCung: formatPhiCung(getHourPhi(), gender),
			hourMang: getMang(lunar.getTimeNaYin()),
			hourSinhCung: getSinhCungTrigram(
				lunar.getTimeGanIndex(),
				lunar.getTimeZhiIndex(),
			),
			sum,
			solarSum,
			solarRemainder,
			solarFinalQuotient,
			solarOriginalRemainder,
			solarOriginalQuotient,
			solarOriginalFinalQuotient,
			solarSpecialSteps,
			remainder,
			quotient,
			finalQuotient,
			originalRemainder,
			originalQuotient,
			originalFinalQuotient,
			specialSteps,
			jieQi: vietnameseJieQi,
			changingLine,
			solarYear: year,
			solarMonth: month,
			solarDay: day,
			solarHour: hour,
			solarMinute: minute,
			rawPillarLines,
			pillarLines: activePillarLines,
			cancelledPillarIndices,
			rawSolarPillarLines,
			solarPillarLines: activeSolarPillarLines,
			cancelledSolarPillarIndices,
		};
	} catch (e) {
		return null;
	}
}

function MarriageDateTable({
	title,
	date,
	lunarInfo,
	onChange,
}: {
	title: string;
	date: any;
	lunarInfo: any;
	onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
	return (
		<div className="flex-1 bg-[#F2F2EB] border border-gray-200 rounded-xl p-3 sm:p-4 shadow-sm overflow-x-auto">
			<div className="flex items-center gap-2 mb-4 border-b border-gray-100 pb-3">
				<div className="w-1.5 h-6 bg-amber-500 rounded-full"></div>
				<input
					type="text"
					name="name"
					value={date.name}
					onChange={onChange}
					placeholder="Nhập tên..."
					className="bg-transparent text-gray-900 font-serif font-bold text-xl focus:outline-none w-full placeholder:text-gray-300"
				/>
			</div>
			<div className="min-w-0">
				<div className="grid grid-cols-[35px_0.4fr_0.4fr_1.4fr_1.4fr_1.2fr_1.2fr] items-stretch border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
					{/* Headers */}
					<div className="bg-gray-100 border-r border-gray-200"></div>
					<div className="bg-gray-100 text-gray-500 text-[12px] md:text-[13px] lg:text-[14px] uppercase tracking-wider py-2 text-center font-bold border-r border-gray-200">
						Dương
					</div>
					<div className="bg-gray-100 text-gray-500 text-[12px] md:text-[13px] lg:text-[14px] uppercase tracking-wider py-2 text-center font-bold border-r border-gray-200">
						Âm
					</div>
					<div className="bg-gray-100 text-gray-500 text-[12px] md:text-[13px] lg:text-[14px] uppercase tracking-wider py-2 text-center font-bold border-r border-gray-200">
						Can Chi
					</div>
					<div className="bg-gray-100 text-gray-500 text-[12px] md:text-[13px] lg:text-[14px] uppercase tracking-wider py-2 text-center font-bold border-r border-gray-200">
						Mạng
					</div>
					<div className="bg-gray-100 text-gray-500 text-[12px] md:text-[13px] lg:text-[14px] uppercase tracking-wider py-2 text-center font-bold border-r border-gray-200">
						Phi Cung
					</div>
					<div className="bg-gray-100 text-gray-500 text-[12px] md:text-[13px] lg:text-[14px] uppercase tracking-wider py-2 text-center font-bold">
						Sinh Cung
					</div>

					{/* Năm */}
					<div className="bg-gray-100 text-gray-400 text-[9px] font-bold uppercase tracking-widest py-2 text-center flex items-center justify-center border-t border-gray-200">
						Năm
					</div>
					<div className="p-1 border-t border-r border-gray-100 bg-[#F2F2EB]">
						<input
							type="number"
							name="year"
							value={date.year}
							onChange={onChange}
							className="bg-transparent text-gray-900 text-xs py-0.5 font-mono font-medium focus:outline-none w-full text-center min-w-[50px]"
						/>
					</div>
					<div className="text-xs text-gray-600 font-mono text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center font-bold">
						{date.year ? (lunarInfo?.lunarYear || date.year) : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] font-black whitespace-nowrap text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.year ? (lunarInfo?.lunarYearName ? renderColoredCanChi(lunarInfo?.lunarYearName) : '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-gray-600 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.year ? (lunarInfo?.yearMang || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-blue-700 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.year ? (lunarInfo?.yearPhiCung || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-emerald-700 font-bold text-center whitespace-nowrap p-1 border-t border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.year ? (lunarInfo?.yearSinhCung || '--') : '--'}
					</div>

					{/* Tháng */}
					<div className="bg-gray-100 text-gray-400 text-[9px] font-bold uppercase tracking-widest py-2 text-center flex items-center justify-center border-t border-gray-200">
						Tháng
					</div>
					<div className="p-1 border-t border-r border-gray-100 bg-[#F2F2EB]">
						<input
							type="number"
							name="month"
							min="1"
							max="12"
							value={date.month}
							onChange={onChange}
							className="bg-transparent text-gray-900 text-xs py-0.5 font-mono font-medium focus:outline-none w-full text-center"
						/>
					</div>
					<div className="text-xs text-gray-600 font-mono text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center font-bold">
						{date.month ? (lunarInfo?.lunarMonth || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] font-black whitespace-nowrap text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.month ? (lunarInfo?.lunarMonthName ? renderColoredCanChi(lunarInfo?.lunarMonthName) : '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-gray-600 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.month ? (lunarInfo?.monthMang || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-blue-700 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.month ? (lunarInfo?.monthPhiCung || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-emerald-700 font-bold text-center whitespace-nowrap p-1 border-t border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.month ? (lunarInfo?.monthSinhCung || '--') : '--'}
					</div>

					{/* Ngày */}
					<div className="bg-gray-100 text-gray-400 text-[9px] font-bold uppercase tracking-widest py-2 text-center flex items-center justify-center border-t border-gray-200">
						Ngày
					</div>
					<div className="p-1 border-t border-r border-gray-100 bg-[#F2F2EB]">
						<input
							type="number"
							name="day"
							min="1"
							max="31"
							value={date.day}
							onChange={onChange}
							className="bg-transparent text-gray-900 text-xs py-0.5 font-mono font-medium focus:outline-none w-full text-center"
						/>
					</div>
					<div className="text-xs text-gray-600 font-mono text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center font-bold">
						{date.day ? (lunarInfo?.lunarDay || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] font-black whitespace-nowrap text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.day ? (lunarInfo?.lunarDayName ? renderColoredCanChi(lunarInfo?.lunarDayName) : '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-gray-600 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.day ? (lunarInfo?.dayMang || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-blue-700 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.day ? (lunarInfo?.dayPhiCung || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-emerald-700 font-bold text-center whitespace-nowrap p-1 border-t border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.day ? (lunarInfo?.daySinhCung || '--') : '--'}
					</div>

					{/* Giờ */}
					<div className="bg-gray-100 text-gray-400 text-[9px] font-bold uppercase tracking-widest py-2 text-center flex items-center justify-center border-t border-gray-200">
						Giờ
					</div>
					<div className="p-1 border-t border-r border-gray-100 bg-[#F2F2EB]">
						<input
							type="number"
							name="hour"
							min="0"
							max="23"
							value={date.hour}
							onChange={onChange}
							className="bg-transparent text-gray-900 text-xs py-0.5 font-mono font-medium focus:outline-none w-full text-center"
						/>
					</div>
					<div className="text-xs text-gray-600 font-mono text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center font-bold">
						{date.hour !== '' && date.hour !== undefined ? (lunarInfo?.lunarHourIndex || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] font-black whitespace-nowrap text-center p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.hour !== '' && date.hour !== undefined ? (lunarInfo?.lunarHourName ? renderColoredCanChi(lunarInfo?.lunarHourName) : '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-gray-600 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.hour !== '' && date.hour !== undefined ? (lunarInfo?.hourMang || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-blue-700 font-bold text-center whitespace-nowrap p-1 border-t border-r border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.hour !== '' && date.hour !== undefined ? (lunarInfo?.hourPhiCung || '--') : '--'}
					</div>
					<div className="text-[12px] sm:text-[13px] md:text-[14px] lg:text-[15px] text-emerald-700 font-bold text-center whitespace-nowrap p-1 border-t border-gray-100 bg-[#F2F2EB] flex items-center justify-center">
						{date.hour !== '' && date.hour !== undefined ? (lunarInfo?.hourSinhCung || '--') : '--'}
					</div>
				</div>
			</div>
		</div>
	);
}

function getCompatibilityScore(male: any, female: any, maleDate: any, femaleDate: any) {
	if (!male && !female) return null;

	const m = male || {};
	const f = female || {};
	const results: any[] = [];
	let totalScore = 0;
	let maleGoodPoints = 0;
	let femaleGoodPoints = 0;
	let pillarsCompared = 0;

	// ... (canMap, tamHop, etc. remain the same)
    
    // ... (rest of the content remains the same - but update the compare calls)
    // ... (rest of the content remains the same)


	const canMap: Record<string, string[]> = {
		Giáp: ["Kỷ"],
		Kỷ: ["Giáp"],
		Ất: ["Canh"],
		Canh: ["Ất"],
		Bính: ["Tân"],
		Tân: ["Bính"],
		Đinh: ["Nhâm"],
		Nhâm: ["Đinh"],
		Mậu: ["Quý"],
		Quý: ["Mậu"],
	};
	const canKhac: Record<string, string[]> = {
		Giáp: ["Canh", "Tân"],
		Ất: ["Canh", "Tân"],
		Bính: ["Nhâm", "Quý"],
		Đinh: ["Nhâm", "Quý"],
		Mậu: ["Giáp", "Ất"],
		Kỷ: ["Giáp", "Ất"],
		Canh: ["Bính", "Đinh"],
		Tân: ["Bính", "Đinh"],
		Nhâm: ["Mậu", "Kỷ"],
		Quý: ["Mậu", "Kỷ"],
	};
	const tamHop = [
		["Thân", "Tý", "Thìn"],
		["Dần", "Ngọ", "Tuất"],
		["Tỵ", "Dậu", "Sửu"],
		["Hợi", "Mão", "Mùi"],
	];
	const lucHop = [
		["Tý", "Sửu"],
		["Dần", "Hợi"],
		["Mão", "Tuất"],
		["Thìn", "Dậu"],
		["Tỵ", "Thân"],
		["Ngọ", "Mùi"],
	];
	const tuHanhXung = [
		["Tý", "Ngọ", "Mão", "Dậu"],
		["Thìn", "Tuất", "Sửu", "Mùi"],
		["Dần", "Thân", "Tỵ", "Hợi"],
	];

	const canElements: Record<string, string> = {
		Giáp: "Mộc",
		Ất: "Mộc",
		Bính: "Hỏa",
		Đinh: "Hỏa",
		Mậu: "Thổ",
		Kỷ: "Thổ",
		Canh: "Kim",
		Tân: "Kim",
		Nhâm: "Thủy",
		Quý: "Thủy",
	};
	const chiElements: Record<string, string> = {
		Tý: "Thủy",
		Sửu: "Thổ",
		Dần: "Mộc",
		Mão: "Mộc",
		Thìn: "Thổ",
		Tỵ: "Hỏa",
		Ngọ: "Hỏa",
		Mùi: "Thổ",
		Thân: "Kim",
		Dậu: "Kim",
		Tuất: "Thổ",
		Hợi: "Thủy",
	};

	const sinh: Record<string, string> = {
		Kim: "Thủy",
		Thủy: "Mộc",
		Mộc: "Hỏa",
		Hỏa: "Thổ",
		Thổ: "Kim",
	};
	const khac: Record<string, string> = {
		Kim: "Mộc",
		Mộc: "Thổ",
		Thổ: "Thủy",
		Thủy: "Hỏa",
		Hỏa: "Kim",
	};

	const phiCungMap: Record<string, Record<string, string>> = {
		Khảm: {
			Khảm: "Phục Vị",
			Khôn: "Tuyệt Mệnh",
			Chấn: "Thiên Y",
			Tốn: "Sinh Khí",
			Càn: "Lục Sát",
			Đoài: "Họa Hại",
			Cấn: "Ngũ Quỷ",
			Ly: "Diên Niên",
		},
		Khôn: {
			Khảm: "Tuyệt Mệnh",
			Khôn: "Phục Vị",
			Chấn: "Họa Hại",
			Tốn: "Ngũ Quỷ",
			Càn: "Diên Niên",
			Đoài: "Thiên Y",
			Cấn: "Sinh Khí",
			Ly: "Lục Sát",
		},
		Chấn: {
			Khảm: "Thiên Y",
			Khôn: "Họa Hại",
			Chấn: "Phục Vị",
			Tốn: "Diên Niên",
			Càn: "Ngũ Quỷ",
			Đoài: "Tuyệt Mệnh",
			Cấn: "Lục Sát",
			Ly: "Sinh Khí",
		},
		Tốn: {
			Khảm: "Sinh Khí",
			Khôn: "Ngũ Quỷ",
			Chấn: "Diên Niên",
			Tốn: "Phục Vị",
			Càn: "Họa Hại",
			Đoài: "Lục Sát",
			Cấn: "Tuyệt Mệnh",
			Ly: "Thiên Y",
		},
		Càn: {
			Khảm: "Lục Sát",
			Khôn: "Diên Niên",
			Chấn: "Ngũ Quỷ",
			Tốn: "Họa Hại",
			Càn: "Phục Vị",
			Đoài: "Sinh Khí",
			Cấn: "Thiên Y",
			Ly: "Tuyệt Mệnh",
		},
		Đoài: {
			Khảm: "Họa Hại",
			Khôn: "Thiên Y",
			Chấn: "Tuyệt Mệnh",
			Tốn: "Lục Sát",
			Càn: "Sinh Khí",
			Đoài: "Phục Vị",
			Cấn: "Diên Niên",
			Ly: "Ngũ Quỷ",
		},
		Cấn: {
			Khảm: "Ngũ Quỷ",
			Khôn: "Sinh Khí",
			Chấn: "Lục Sát",
			Tốn: "Tuyệt Mệnh",
			Càn: "Thiên Y",
			Đoài: "Diên Niên",
			Cấn: "Phục Vị",
			Ly: "Họa Hại",
		},
		Ly: {
			Khảm: "Diên Niên",
			Khôn: "Lục Sát",
			Chấn: "Sinh Khí",
			Tốn: "Thiên Y",
			Càn: "Tuyệt Mệnh",
			Đoài: "Ngũ Quỷ",
			Cấn: "Họa Hại",
			Ly: "Phục Vị",
		},
	};

	const tot = ["Sinh Khí", "Diên Niên", "Thiên Y", "Phục Vị", "Phúc Đức"];

	const calculateGoodness = (mEl: string, fEl: string) => {
		if (sinh[fEl] === mEl) return { m: 1, f: 0 }; // Female generates Male -> Male Good
		if (sinh[mEl] === fEl) return { m: 0, f: 1 }; // Male generates Female -> Female Good
		if (khac[mEl] === fEl) return { m: 1, f: 0 }; // Male overcomes Female -> Male Good
		if (khac[fEl] === mEl) return { m: 0, f: 1 }; // Female overcomes Male -> Female Good
		return { m: 0.5, f: 0.5 }; // Same element
	};

	const compare = (
		mGanZhi: string,
		fGanZhi: string,
		mMangFull: string,
		fMangFull: string,
		mPhiFull: string,
		fPhiFull: string,
		mSinhFull: string,
		fSinhFull: string,
		weight: number,
		label: string,
	) => {
		if (!mGanZhi || !fGanZhi) return;

		pillarsCompared++;

		const mCan = mGanZhi.split(" ")[0];
		const fCan = fGanZhi.split(" ")[0];
		const mChi = mGanZhi.split(" ")[1];
		const fChi = fGanZhi.split(" ")[1];
		const mMang = mMangFull.split(" ").pop() || "";
		const fMang = fMangFull.split(" ").pop() || "";
		const mPhi = mPhiFull.split(" ")[0];
		const fPhi = fPhiFull.split(" ")[0];
		const mSinh = mSinhFull.split(" ")[0];
		const fSinh = fSinhFull.split(" ")[0];

		const wCan = weight * 0.2;
		const wChi = weight * 0.2;
		const wMang = weight * 0.2;
		const wPhi = weight * 0.2;
		const wSinh = weight * 0.2;

		// Can
		let canScore = wCan / 2;
		let canDesc = "Bình thường";
		if (canMap[mCan]?.includes(fCan)) {
			canScore = wCan;
			canDesc = "Tương hợp";
		} else if (canKhac[mCan]?.includes(fCan) || canKhac[fCan]?.includes(mCan)) {
			canScore = 0;
			canDesc = "Tương khắc";
		}

		// Chi
		let chiScore = wChi / 2;
		let chiDesc = "Bình thường";
		if (tamHop.some((g) => g.includes(mChi) && g.includes(fChi))) {
			chiScore = wChi;
			chiDesc = "Tam hợp";
		} else if (lucHop.some((g) => g.includes(mChi) && g.includes(fChi))) {
			chiScore = wChi;
			chiDesc = "Lục hợp";
		} else if (tuHanhXung.some((g) => g.includes(mChi) && g.includes(fChi))) {
			chiScore = 0;
			chiDesc = "Tứ hành xung";
		}

		// Mang
		let mangScore = wMang / 2;
		let mangDesc = "Bình thường";
		if (sinh[mMang] === fMang || sinh[fMang] === mMang) {
			mangScore = wMang;
			mangDesc = "Tương sinh";
		} else if (mMang === fMang) {
			mangScore = wMang * 0.75;
			mangDesc = "Bình hòa";
		} else if (khac[mMang] === fMang || khac[fMang] === mMang) {
			mangScore = 0;
			mangDesc = "Tương khắc";
		}

		// Phi Cung
		const phiBatTrach = phiCungMap[mPhi]?.[fPhi] || "Bình thường";
		const phiScore = tot.includes(phiBatTrach)
			? wPhi
			: phiBatTrach === "Bình thường"
				? wPhi / 2
				: 0;

		// Sinh Cung
		let sinhBatTrach = phiCungMap[mSinh]?.[fSinh] || "Bình thường";

		// Custom mapping for Sinh Cung as requested
		if (sinhBatTrach === "Thiên Y") sinhBatTrach = "Phúc Đức";
		else if (sinhBatTrach === "Diên Niên" || sinhBatTrach === "Phúc Đức")
			sinhBatTrach = "Họa Hại";
		else if (sinhBatTrach === "Họa Hại") sinhBatTrach = "Ngũ Quỷ";
		else if (sinhBatTrach === "Ngũ Quỷ") sinhBatTrach = "Thiên Y";

		// Calculate score: Good ones get full points, bad ones (Họa Hại, Ngũ Quỷ, etc.) get 0
		let sinhScore = tot.includes(sinhBatTrach)
			? wSinh
			: sinhBatTrach === "Bình thường"
				? wSinh / 2
				: 0;
		if (["Họa Hại", "Ngũ Quỷ", "Tuyệt Mệnh", "Lục Sát"].includes(sinhBatTrach))
			sinhScore = 0;

		// Goodness Calculation (Can & Chi)
		const canGood = calculateGoodness(canElements[mCan], canElements[fCan]);
		const chiGood = calculateGoodness(chiElements[mChi], chiElements[fChi]);
		maleGoodPoints += canGood.m + chiGood.m;
		femaleGoodPoints += canGood.f + chiGood.f;

		results.push({
			label,
			can: {
				male: mCan,
				female: fCan,
				score: canScore,
				max: wCan,
				desc: canDesc,
			},
			chi: {
				male: mChi,
				female: fChi,
				score: chiScore,
				max: wChi,
				desc: chiDesc,
			},
			mang: {
				male: mMangFull,
				female: fMangFull,
				score: mangScore,
				max: wMang,
				desc: mangDesc,
			},
			phiCung: {
				male: mPhiFull,
				female: fPhiFull,
				score: phiScore,
				max: wPhi,
				desc: phiBatTrach,
			},
			sinhCung: {
				male: mSinhFull,
				female: fSinhFull,
				score: sinhScore,
				max: wSinh,
				desc: sinhBatTrach,
			},
		});

		totalScore += canScore + chiScore + mangScore + phiScore + sinhScore;
	};

	compare(
		m.lunarYearName,
		f.lunarYearName,
		m.yearMang,
		f.yearMang,
		m.yearPhiCung,
		f.yearPhiCung,
		m.yearSinhCung,
		f.yearSinhCung,
		20,
		"Trụ Năm",
	);

	if (maleDate.month !== "" && femaleDate.month !== "" && maleDate.month !== undefined && femaleDate.month !== undefined) {
		compare(
			m.lunarMonthName,
			f.lunarMonthName,
			m.monthMang,
			f.monthMang,
			m.monthPhiCung,
			f.monthPhiCung,
			m.monthSinhCung,
			f.monthSinhCung,
			20,
			"Trụ Tháng",
		);
	}
	if (maleDate.day !== "" && femaleDate.day !== "" && maleDate.day !== undefined && femaleDate.day !== undefined) {
		compare(
			m.lunarDayName,
			f.lunarDayName,
			m.dayMang,
			f.dayMang,
			m.dayPhiCung,
			f.dayPhiCung,
			m.daySinhCung,
			f.daySinhCung,
			40,
			"Trụ Ngày",
		);
	}
	if (maleDate.hour !== "" && femaleDate.hour !== "" && maleDate.hour !== undefined && femaleDate.hour !== undefined) {
		compare(
			m.lunarHourName,
			f.lunarHourName,
			m.hourMang,
			f.hourMang,
			m.hourPhiCung,
			f.hourPhiCung,
			m.hourSinhCung,
			f.hourSinhCung,
			20,
			"Trụ Giờ",
		);
	}

	return {
		totalScore: Math.round(totalScore),
		results,
		maleGoodPercent: Math.round((maleGoodPoints / ((pillarsCompared || 1) * 2)) * 100),
		femaleGoodPercent: Math.round((femaleGoodPoints / ((pillarsCompared || 1) * 2)) * 100),
	};
}

function calculateElementDistribution(pillars: any[]) {
	const distribution: Record<string, number> = {
		Mộc: 0,
		Hỏa: 0,
		Thổ: 0,
		Kim: 0,
		Thủy: 0,
	};

	pillars.forEach((p) => {
		// Stem (Can) - 12.5%
		const stemElement = GAN_INFO[p.gan]?.element;
		if (stemElement) {
			distribution[stemElement] += 12.5;
		}

		// Branch (Chi) - Hidden Stems (Can ẩn)
		const hiddenStems = TANG_DON[p.zhi] || [];
		if (hiddenStems.length === 1) {
			const el = GAN_INFO[hiddenStems[0]]?.element;
			if (el) distribution[el] += 12.5;
		} else if (hiddenStems.length === 2) {
			const el1 = GAN_INFO[hiddenStems[0]]?.element;
			const el2 = GAN_INFO[hiddenStems[1]]?.element;
			if (el1) distribution[el1] += 6.5;
			if (el2) distribution[el2] += 6;
		} else if (hiddenStems.length === 3) {
			const el1 = GAN_INFO[hiddenStems[0]]?.element;
			const el2 = GAN_INFO[hiddenStems[1]]?.element;
			const el3 = GAN_INFO[hiddenStems[2]]?.element;
			if (el1) distribution[el1] += 6;
			if (el2) distribution[el2] += 4.5;
			if (el3) distribution[el3] += 2;
		}
	});

	return Object.entries(distribution)
		.map(([name, value]) => ({ name, value: Number(value.toFixed(1)) }))
		.filter((item) => item.value > 0);
}

const ELEMENT_MOTHER: Record<string, string> = {
	Mộc: "Thủy",
	Hỏa: "Mộc",
	Thổ: "Hỏa",
	Kim: "Thổ",
	Thủy: "Kim",
};

function FiveElementsChart({
	pillars,
	dayMasterElement,
	gender,
}: {
	pillars: any[];
	dayMasterElement: string;
	gender: string;
}) {
	const data = calculateElementDistribution(pillars);

	const yearGan = pillars[0]?.gan;
	const polarity = GAN_INFO[yearGan]?.polarity;
	const isMale = gender === "male";
	let destYangYin = "Không rõ";
	if (polarity) {
		destYangYin =
			polarity === "Yang"
				? isMale
					? "Dương Nam"
					: "Dương Nữ"
				: isMale
					? "Âm Nam"
					: "Âm Nữ";
	}

	const motherEl = ELEMENT_MOTHER[dayMasterElement] || "";
	const selfVal = data.find((d) => d.name === dayMasterElement)?.value || 0;
	const motherVal = data.find((d) => d.name === motherEl)?.value || 0;
	const totalSupport = selfVal + motherVal;

	// Rule of thumb for FiveElementsChart: > 40% combined is considered strong if it's out of 5.
	const isVuong = totalSupport >= 45;
	const strengthStr = isVuong ? "Thân Vượng" : "Thân Nhược";

	return (
		<div className="w-full mt-6 bg-[#F2F2EB] border border-gray-100 rounded-xl p-4 shadow-sm flex flex-col items-center">
			<h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.3em] mb-2">
				Phân Bổ Ngũ Hành (Nhật Chủ: {dayMasterElement})
			</h3>
			<div className="w-full h-[320px] overflow-visible">
				<ResponsiveContainer width="100%" height="100%">
					<PieChart margin={{ top: 20, right: 20, left: 20, bottom: 20 }}>
						<Pie
							data={data}
							cx="50%"
							cy="50%"
							innerRadius="35%"
							outerRadius="55%"
							paddingAngle={5}
							dataKey="value"
							label={({
								cx,
								cy,
								midAngle,
								innerRadius,
								outerRadius,
								value,
								name,
								x,
								y,
								textAnchor,
							}) => {
								const thapThan = getThapThanClass(dayMasterElement || '', name || '');
								return (
									<text
										x={x}
										y={y}
										textAnchor={textAnchor}
										dominantBaseline="central"
										fontSize="11"
										fontWeight="bold"
										fill="#475569"
									>
										<tspan x={x} dy="-0.6em">
											{name} ({thapThan})
										</tspan>
										<tspan x={x} dy="1.2em">
											{value}%
										</tspan>
									</text>
								);
							}}
							labelLine={{ stroke: "#94a3b8", strokeWidth: 1 }}
						>
							{data.map((entry, index) => (
								<Cell key={`cell-${index}`} fill={ELEMENT_COLORS[entry.name]} />
							))}
						</Pie>
						<Tooltip
							formatter={(value: any) => [`${value}%`, "Tỷ lệ"] as [string, string]}
							contentStyle={{
								borderRadius: "8px",
								border: "none",
								boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
							}}
						/>
						<Legend
							verticalAlign="bottom"
							height={30}
							iconSize={10}
							wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }}
						/>
					</PieChart>
				</ResponsiveContainer>
			</div>

			<div className="mt-4 pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between w-full text-xs text-gray-600 gap-2 px-2">
				<div className="flex items-center gap-1.5 bg-amber-50 px-4 py-1.5 rounded-full border border-amber-100 shadow-sm">
					<span className="font-bold text-amber-800">Âm Dương:</span>
					<span className="font-medium text-amber-900">{destYangYin}</span>
				</div>
				<div className="flex items-center gap-1.5 bg-blue-50 px-4 py-1.5 rounded-full border border-blue-100 shadow-sm">
					<span className="font-bold text-blue-800">Cường Nhược:</span>
					<span className="font-medium text-blue-900">
						{strengthStr} (Lực trợ: {totalSupport.toFixed(1)}%)
					</span>
				</div>
			</div>
		</div>
	);
}

const JIE_QI_VIET: Record<string, string> = {
	冬至: "Đông Chí",
	小寒: "Tiểu Hàn",
	大寒: "Đại Hàn",
	立春: "Lập Xuân",
	雨水: "Vũ Thủy",
	惊蛰: "Kinh Trập",
	驚蟄: "Kinh Trập",
	春分: "Xuân Phân",
	清明: "Thanh Minh",
	谷雨: "Cốc Vũ",
	穀雨: "Cốc Vũ",
	立夏: "Lập Hạ",
	小满: "Tiểu Mãn",
	小滿: "Tiểu Mãn",
	芒种: "Mang Chủng",
	芒種: "Mang Chủng",
	夏至: "Hạ Chí",
	小暑: "Tiểu Thử",
	大暑: "Đại Thử",
	立秋: "Lập Thu",
	处暑: "Xử Thử",
	處暑: "Xử Thử",
	白露: "Bạch Lộ",
	秋分: "Thu Phân",
	寒露: "Hàn Lộ",
	霜降: "Sương Giáng",
	立冬: "Lập Đông",
	小雪: "Tiểu Tuyết",
	大雪: "Đại Tuyết",
};

const JieQiModal = ({
	year,
	onClose,
}: {
	year: number;
	onClose: () => void;
}) => {
	const [terms, setTerms] = useState<any[]>([]);

	useEffect(() => {
		if (!year || year < 1) return;
		try {
			const lunar1 = Solar.fromYmd(year, 6, 1).getLunar();
			const table1 = lunar1.getJieQiTable() as any;
			const lunar2 = Solar.fromYmd(year + 1, 1, 1).getLunar();
			const table2 = lunar2.getJieQiTable() as any;

			const allNames = lunar1.getJieQiList() as string[];
			const result: any[] = [];

			allNames.forEach((name) => {
				let d = table1[name];
				let added = false;
				const vietName = JIE_QI_VIET[name] || name;
				if (d && d.getYear() === year) {
					result.push({ name: vietName, solar: d });
					added = true;
				}
				if (!added) {
					d = table2[name];
					if (d && d.getYear() === year) {
						result.push({ name: vietName, solar: d });
					}
				}
			});

			result.sort((a, b) =>
				a.solar.toYmdHms().localeCompare(b.solar.toYmdHms()),
			);
			setTerms(result);
		} catch (e) {
			console.error(e);
		}
	}, [year]);

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
			onClick={onClose}
		>
			<div
				className="bg-[#F2F2EB] rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[85vh]"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
					<h3 className="font-bold text-gray-800 uppercase tracking-wider">
						Bảng Tra Tiết Khí Năm {year}
					</h3>
					<button
						onClick={onClose}
						className="p-1.5 hover:bg-gray-200 rounded-full text-gray-500 transition-colors"
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="20"
							height="20"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth="2"
								d="M6 18L18 6M6 6l12 12"
							/>
						</svg>
					</button>
				</div>
				<div className="overflow-y-auto p-4">
					<div className="grid grid-cols-2 gap-3">
						{terms.map((term, idx) => (
							<div
								key={idx}
								className="flex flex-col p-3 border border-gray-100 rounded-xl bg-gray-50/50 hover:bg-amber-50 hover:border-amber-200 transition-colors"
							>
								<span className="text-amber-700 font-bold text-sm tracking-wide">
									{term.name}
								</span>
								<span className="text-gray-600 font-mono text-xs mt-1">
									{term.solar.toYmdHms()}
								</span>
							</div>
						))}
					</div>
				</div>
			</div>
		</div>
	);
};

import { useLanguage } from "./contexts/LanguageContext";

export default function App() {
	const { t } = useLanguage();
	const [showSettings, setShowSettings] = useState(false);
	const [userApiKey, setUserApiKey] = useState(() => {
		try {
			return typeof window !== "undefined" ? localStorage.getItem("user_gemini_key") || "" : "";
		} catch (e) {
			return "";
		}
	});
	const [accessCode, setAccessCode] = useState(() => {
		try {
			return typeof window !== "undefined" ? localStorage.getItem("user_access_code") || "" : "";
		} catch (e) {
			return "";
		}
	});
	const [user, setUser] = useState<any>(null);
	const [showAdmin, setShowAdmin] = useState(false);
	const [copySuccess, setCopySuccess] = useState(false);

	useEffect(() => {
		const unsubscribe = onAuthStateChanged(auth, (u: any) => {
			setUser(u);
		});
		return () => unsubscribe();
	}, []);

	useEffect(() => {
		if (showSettings) {
			try {
				setUserApiKey(localStorage.getItem("user_gemini_key") || "");
				setAccessCode(localStorage.getItem("user_access_code") || "");
			} catch (e) { }
		}
	}, [showSettings]);

	const saveSettings = () => {
		try {
			localStorage.setItem("user_gemini_key", userApiKey);
			localStorage.setItem("user_access_code", accessCode);
			localStorage.setItem("user_gemini_model", selectedModel);
		} catch (e) {
			console.warn("Could not save settings to localStorage.");
		}
		setShowSettings(false);
	};

	const handleCopyLink = () => {
		navigator.clipboard.writeText("https://aistudio.google.com/app/apikey");
		setCopySuccess(true);
		setTimeout(() => setCopySuccess(false), 2000);
	};
	const [activeTab, setActiveTab] = useState<
		| "lichBatQuai"
		| "xemNgay"
		| "gieoQue"
		| "honNhan"
		| "thaiTo"
		| "kyMon"
	>("lichBatQuai");
	const [selectedModel, setSelectedModel] = useState(() => {
		try {
			return "";
		} catch (e) {
			return "";
		}
	});
	const [gieoQueMode, setGieoQueMode] = useState<
		"thuCong" | "linhUng" | "yNghia"
	>("thuCong");
	const [manualLines, setManualLines] = useState<boolean[]>([
		true,
		true,
		true,
		true,
		true,
		true,
	]); // true = Yang, false = Yin. Index 0 is Hào 1
	const [manualMovingLines, setManualMovingLines] = useState<Set<number>>(
		new Set(),
	);
	const [manualToggledLines, setManualToggledLines] = useState<Set<number>>(
		new Set(),
	);
	const [manualIsCast, setManualIsCast] = useState<boolean>(false);
	const [manualCastDate, setManualCastDate] = useState<{
		year: number | string;
		month: number | string;
		day: number | string;
		hour: number | string;
	}>(() => {
		const now = new Date();
		return {
			year: now.getFullYear(),
			month: now.getMonth() + 1,
			day: now.getDate(),
			hour: now.getHours(),
		};
	});
	const [manualCastLunarInfo, setManualCastLunarInfo] = useState<any>(null);
	const [linhUngLines, setLinhUngLines] = useState<number[]>([]);
	const [linhUngToggledLines, setLinhUngToggledLines] = useState<Set<number>>(
		new Set(),
	);
	const [linhUngDateInfo, setLinhUngDateInfo] = useState<any>(null);
	const [linhUngShowMain, setLinhUngShowMain] = useState(false);
	const [linhUngShowChanged, setLinhUngShowChanged] = useState(false);
	const [selectedLookupHex, setSelectedLookupHex] = useState<{
		upper: number;
		lower: number;
	} | null>(null);
	const [gieoQueQuestion, setGieoQueQuestion] = useState("");
	const [gieoQueAnalysis, setGieoQueAnalysis] = useState("");
	const [isAnalyzingGieoQue, setIsAnalyzingGieoQue] = useState(false);
	const tieuVanRef = useRef<HTMLDivElement>(null);
	const liuNianRef = useRef<HTMLDivElement>(null);
	const liuThangRef = useRef<HTMLDivElement>(null);
	const liuNgayRef = useRef<HTMLDivElement>(null);
	const [showJieQiModal, setShowJieQiModal] = useState(false);
	const [selectedLiuNian, setSelectedLiuNian] = useState<number>(
		new Date().getFullYear(),
	);
	const [liuNianStartYear, setLiuNianStartYear] = useState<number>(
		new Date().getFullYear(),
	);
	const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(0);
	const [selectedDayIdx, setSelectedDayIdx] = useState<number>(0);
	const [selectedHourIdx, setSelectedHourIdx] = useState<number>(-1);
	const [savedProfiles, setSavedProfiles] = useState<any[]>([]);
	const [showProfileList, setShowProfileList] = useState(false);

	const handleSaveApiKey = () => {
		if (userApiKey.trim()) {
			try {
				localStorage.setItem("user_gemini_key", userApiKey.trim());
				localStorage.setItem("user_gemini_model", selectedModel);
			} catch (e) {
				console.warn("Could not save to localStorage.");
			}
			setShowSettings(false);
			alert("Đã lưu cấu hình API thành công!");
		}
	};

	const handleClearApiKey = () => {
		try {
			localStorage.removeItem("user_gemini_key");
		} catch (e) {}
		setUserApiKey("");
		alert("Đã xóa cấu hình API!");
	};

	useEffect(() => {
		// Ngăn chặn hành vi "Kéo để tải lại" (Pull-to-refresh) trên ứng dụng APK/WebView
		const handleTouchStart = (e: TouchEvent) => {
			if (e.touches.length !== 1) return;
			const scrollY = window.scrollY || document.documentElement.scrollTop;
			if (scrollY === 0) {
				// Có thể thêm logic kiểm tra hướng vuốt ở đây nếu cần
			}
		};

		const handleTouchMove = (e: TouchEvent) => {
			// Nếu overscroll-behavior: none trong CSS chưa đủ, ta có thể can thiệp thêm ở đây
		};

		document.addEventListener("touchstart", handleTouchStart, {
			passive: true,
		});
		return () => document.removeEventListener("touchstart", handleTouchStart);
	}, []);

	useEffect(() => {
		try {
			const saved = localStorage.getItem("bazi_profiles");
			if (saved) {
				setSavedProfiles(JSON.parse(saved));
			}
		} catch (e) {
			console.error("Failed to parse saved profiles", e);
		}
	}, []);

	const saveCurrentProfile = () => {
		const newProfile = {
			id: Date.now().toString(),
			name: date.name || "Người dùng",
			year: date.year,
			month: date.month,
			day: date.day,
			hour: date.hour,
			gender: gender,
			isLunar: isLunarInput,
			createdAt: Date.now(),
		};
		const updated = [newProfile, ...savedProfiles];
		setSavedProfiles(updated);
		try {
			localStorage.setItem("bazi_profiles", JSON.stringify(updated));
		} catch (e) {
			console.warn("Could not save to localStorage.");
		}
		alert("Đã lưu lá số thành công!");
	};

	const deleteProfile = (id: string) => {
		const updated = savedProfiles.filter((p) => p.id !== id);
		setSavedProfiles(updated);
		try {
			localStorage.setItem("bazi_profiles", JSON.stringify(updated));
		} catch (e) {
			console.warn("Could not save to localStorage.");
		}
	};

	const loadProfile = (profile: any) => {
		setDate({
			name: profile.name,
			year: profile.year,
			month: profile.month,
			day: profile.day,
			hour: profile.hour,
		});
		setGender(profile.gender);
		setIsLunarInput(profile.isLunar);
		setShowProfileList(false);
	};

	const baziMonths = useMemo(() => {
		if (!selectedLiuNian) return [];
		let solar = Solar.fromYmdHms(selectedLiuNian, 1, 15, 12, 0, 0);

		// Tìm ngày đầu tiên của năm Bát Tự (Lập Xuân) cho năm selectedLiuNian
		while (true) {
			const ec = solar.getLunar().getEightChar(2);
			// Bắt đầu một năm mới khi tháng là Dần và ngày tiết khí đã điểm
			if (translateGanZhi(ec.getMonthZhi()) === "Dần") {
				break;
			}
			solar = solar.next(1);
		}

		const months = [];
		for (let i = 0; i < 12; i++) {
			const currentMonthDays = [];
			const ecStart = solar.getLunar().getEightChar(2);
			const currentGanZhi = translateGanZhi(ecStart.getMonth());
			const currentZhi = translateGanZhi(ecStart.getMonthZhi());
			const currentGan = translateGanZhi(ecStart.getMonthGan());

			while (true) {
				currentMonthDays.push(solar);
				solar = solar.next(1);
				const ecNext = solar.getLunar().getEightChar(2);
				if (translateGanZhi(ecNext.getMonth()) !== currentGanZhi) {
					break;
				}
			}

			months.push({
				name: currentZhi,
				ganZhi: currentGanZhi,
				gan: currentGan,
				zhi: currentZhi,
				days: currentMonthDays,
			});
		}
		return months;
	}, [selectedLiuNian]);

	const [isLunarInput, setIsLunarInput] = useState(false);
	const [date, setDate] = useState<{
		name: string;
		year: number | string;
		month: number | string;
		day: number | string;
		hour: number | string;
	}>(() => {
		const now = new Date();
		return {
			name: "Hội Viên",
			year: now.getFullYear(),
			month: now.getMonth() + 1,
			day: now.getDate(),
			hour: now.getHours(),
		};
	});

	const [baguaDate, setBaguaDate] = useState<{
		year: number | string;
		month: number | string;
		day: number | string;
		hour: number | string;
		minute: number | string;
	}>(() => {
		const now = new Date();
		return {
			year: now.getFullYear(),
			month: now.getMonth() + 1,
			day: now.getDate(),
			hour: now.getHours(),
			minute: now.getMinutes(),
		};
	});
	const [baguaLunarInfo, setBaguaLunarInfo] = useState<any>(null);
	const [isBaguaAutoUpdate, setIsBaguaAutoUpdate] = useState(true);

	const [maleDate, setMaleDate] = useState<{
		name: string;
		year: number | string;
		month: number | string;
		day: number | string;
		hour: number | string;
	}>({
		name: "Nam",
		year: '',
		month: '',
		day: '',
		hour: '',
	});
	const [femaleDate, setFemaleDate] = useState<{
		name: string;
		year: number | string;
		month: number | string;
		day: number | string;
		hour: number | string;
	}>({
		name: "Nữ",
		year: '',
		month: '',
		day: '',
		hour: '',
	});

	const [maleLunarInfo, setMaleLunarInfo] = useState<any>(null);
	const [femaleLunarInfo, setFemaleLunarInfo] = useState<any>(null);

	const [lunarInfo, setLunarInfo] = useState<any>(null);
	const [gender, setGender] = useState<"male" | "female">("male");

	const pillars = useMemo(() => {
		if (!lunarInfo?.lunar) return [];
		const eightChar = lunarInfo.lunar.getEightChar(2);
		return [
			{
				label: t("bazi.year"),
				gan: t(translateGanZhi(eightChar.getYearGan())),
				zhi: t(translateGanZhi(eightChar.getYearZhi())),
				nayin: t(
					NAYIN_MAP[lunarInfo.lunar.getYearNaYin()] ||
						lunarInfo.lunar.getYearNaYin(),
				),
			},
			{
				label: `${t("bazi.month")} ${Math.abs(lunarInfo.lunar.getMonth())}`,
				gan: t(translateGanZhi(eightChar.getMonthGan())),
				zhi: t(translateGanZhi(eightChar.getMonthZhi())),
				nayin: t(
					NAYIN_MAP[lunarInfo.lunar.getMonthNaYin()] ||
						lunarInfo.lunar.getMonthNaYin(),
				),
			},
			{
				label: t("bazi.day"),
				gan: t(translateGanZhi(eightChar.getDayGan())),
				zhi: t(translateGanZhi(eightChar.getDayZhi())),
				nayin: t(
					NAYIN_MAP[lunarInfo.lunar.getDayNaYin()] ||
						lunarInfo.lunar.getDayNaYin(),
				),
			},
			{
				label: t("bazi.gio"),
				gan: t(translateGanZhi(eightChar.getTimeGan())),
				zhi: t(translateGanZhi(eightChar.getTimeZhi())),
				nayin: t(
					NAYIN_MAP[lunarInfo.lunar.getTimeNaYin()] ||
						lunarInfo.lunar.getTimeNaYin(),
				),
			},
		];
	}, [lunarInfo?.lunar]);

	const dayGan = pillars[2]?.gan || "";

	const liuNianYears = useMemo(() => {
		if (!lunarInfo?.lunar || !dayGan) return [];
		const birthYear = lunarInfo.lunar.getYear();
		return Array.from({ length: 100 }, (_, index) => {
			const currentYear = birthYear + index;
			const solarYear = Solar.fromYmdHms(currentYear, 7, 1, 0, 0, 0);
			const lYear = solarYear.getLunar();
			const gz = translateGanZhi(lYear.getYearInGanZhi());
			const [g, z] = gz.split(" ");
			return {
				year: currentYear,
				g,
				z,
				ttGan: getThapThan(dayGan, g),
				ttZhi: getThapThan(dayGan, TANG_DON[z]?.[0] || ""),
			};
		});
	}, [lunarInfo?.lunar?.getYear(), dayGan]);

	const xiaoYunMap = useMemo(() => {
		if (!lunarInfo?.lunar || !dayGan) return {};
		const eightChar = lunarInfo.lunar.getEightChar(2);
		const yun = eightChar.getYun(gender === "male" ? 1 : 0);
		const daYunList = yun.getDaYun();
		const map: Record<
			number,
			{ g: string; z: string; ttGan: string; ttZhi: string }
		> = {};

		daYunList.forEach((dy: any) => {
			if (typeof dy.getXiaoYun === "function") {
				const xys = dy.getXiaoYun();
				xys.forEach((xy: any) => {
					const gz = translateGanZhi(xy.getGanZhi());
					const [g, z] = gz.split(" ");
					map[xy.getYear()] = {
						g,
						z,
						ttGan: getThapThan(dayGan, g),
						ttZhi: getThapThan(dayGan, TANG_DON[z]?.[0] || ""),
					};
				});
			}
		});
		return map;
	}, [lunarInfo?.lunar, gender, dayGan]);

	const [baziQuestion, setBaziQuestion] = useState<string>("");
	const [baziChat, setBaziChat] = useState<
		{ role: "user" | "model"; text: string }[]
	>([]);
	const [marriageQuestion, setMarriageQuestion] = useState<string>("");
	const [lichQuestion, setLichQuestion] = useState<string>("");
	const [marriageAiAnalysis, setMarriageAiAnalysis] = useState<string>("");
	const [lichAiAnalysis, setLichAiAnalysis] = useState<string>("");
	const [isAnalyzing, setIsAnalyzing] = useState(false);
	const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
	const [isAnalyzingMarriage, setIsAnalyzingMarriage] = useState(false);
	const [isAnalyzingLich, setIsAnalyzingLich] = useState(false);
	const [toggledLines, setToggledLines] = useState<Set<number>>(new Set());
	const [solarToggledLines, setSolarToggledLines] = useState<Set<number>>(
		new Set(),
	);
	const [customRemainder, setCustomRemainder] = useState<number | null>(null);
	const [customQuotient, setCustomQuotient] = useState<number | null>(null);

	const [autoLichAnalysis, setAutoLichAnalysis] = useState<string>("");
	const [isAutoAnalyzing, setIsAutoAnalyzing] = useState(false);
	const [lastAutoAnalyzedSignature, setLastAutoAnalyzedSignature] =
		useState<string>("");
	const lastAutoAnalyzedTimeRef = useRef<number>(0);

	useEffect(() => {
		setCustomRemainder(null);
		setCustomQuotient(null);
	}, [date, baguaDate]);

	const handleLineClick = (lineNum: number) => {
		setToggledLines((prev) => {
			const newSet = new Set<number>(prev);
			if (newSet.has(lineNum)) {
				newSet.delete(lineNum);
			} else {
				newSet.add(lineNum);
			}
			return newSet;
		});
	};

	const handleSolarLineClick = (lineNum: number) => {
		setSolarToggledLines((prev) => {
			const newSet = new Set<number>(prev);
			if (newSet.has(lineNum)) {
				newSet.delete(lineNum);
			} else {
				newSet.add(lineNum);
			}
			return newSet;
		});
	};

	const getTrigramFromBinary = (binary: number[]) => {
		for (let i = 0; i < 8; i++) {
			const b = TRIGRAM_LINES[i as keyof typeof TRIGRAM_LINES].binary;
			if (b[0] === binary[0] && b[1] === binary[1] && b[2] === binary[2]) {
				return i;
			}
		}
		return 0;
	};

	useEffect(() => {
		if (liuThangRef.current)
			liuThangRef.current.scrollTo({ left: 0, behavior: "smooth" });
		if (liuNgayRef.current)
			liuNgayRef.current.scrollTo({ left: 0, behavior: "smooth" });
	}, [selectedLiuNian, selectedMonthIdx]);

	useEffect(() => {
		try {
			const year = Number(date.year);
			const month = Number(date.month);
			const day = Number(date.day);
			const hour = Number(date.hour);

			if (
				!year ||
				year < 1 ||
				!month ||
				month < 1 ||
				month > 12 ||
				!day ||
				day < 1 ||
				day > 31 ||
				isNaN(hour) ||
				hour < 0 ||
				hour > 23
			) {
				return;
			}

			let solarDate: any;
			if (isLunarInput) {
				const lunarDate = Lunar.fromYmd(year, month, day);
				solarDate = lunarDate.getSolar();
			} else {
				solarDate = Solar.fromYmdHms(year, month, day, hour, 0, 0);
			}

			const info = calculateLunarInfo(
				solarDate.getYear(),
				solarDate.getMonth(),
				solarDate.getDay(),
				hour,
				0,
				"male",
			);
			if (info) {
				setLunarInfo(info);
			}
		} catch (error) {
			console.error("Invalid date or lunar input", error);
		}
	}, [date, isLunarInput]);

	useEffect(() => {
		try {
			const year = Number(baguaDate.year);
			const month = Number(baguaDate.month);
			const day = Number(baguaDate.day);
			const hour = Number(baguaDate.hour);
			const minute = Number(baguaDate.minute || 0);

			if (
				!year ||
				year < 1 ||
				!month ||
				month < 1 ||
				month > 12 ||
				!day ||
				day < 1 ||
				day > 31 ||
				isNaN(hour) ||
				hour < 0 ||
				hour > 23 ||
				isNaN(minute) ||
				minute < 0 ||
				minute > 59
			) {
				return;
			}

			const solarDate = Solar.fromYmdHms(
				year,
				month,
				day,
				hour || 0,
				minute,
				0,
			);
			const info = calculateLunarInfo(
				solarDate.getYear(),
				solarDate.getMonth(),
				solarDate.getDay(),
				hour,
				minute,
				"male",
			);
			if (info) {
				setBaguaLunarInfo(info);
			}
		} catch (error) {
			console.error("Invalid bagua date input", error);
		}
	}, [baguaDate]);

	useEffect(() => {
		if (!isBaguaAutoUpdate || activeTab !== "lichBatQuai") return;

		const intervalId = setInterval(() => {
			const now = new Date();
			setBaguaDate((prev) => {
				if (
					prev.year === now.getFullYear() &&
					prev.month === now.getMonth() + 1 &&
					prev.day === now.getDate() &&
					prev.hour === now.getHours() &&
					prev.minute === now.getMinutes()
				) {
					return prev;
				}
				return {
					year: now.getFullYear(),
					month: now.getMonth() + 1,
					day: now.getDate(),
					hour: now.getHours(),
					minute: now.getMinutes(),
				};
			});
		}, 1000);

		return () => clearInterval(intervalId);
	}, [isBaguaAutoUpdate, activeTab]);

	useEffect(() => {
		try {
			const year = Number(maleDate.year);
			const month = Number(maleDate.month);
			const day = Number(maleDate.day);
			const hour = Number(maleDate.hour);

			if (!year) {
				setMaleLunarInfo(null);
				return;
			}

			// If full date is provided
			if (month && day && !isNaN(hour) && month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour >= 0 && hour <= 23) {
				const info = calculateLunarInfo(year, month, day, hour, 0, "male");
				setMaleLunarInfo(info);
			} else {
				// If only year is provided
				const info = calculateYearOnlyInfo(year, "male");
				setMaleLunarInfo(info);
			}
		} catch (e) {}
	}, [maleDate]);

	useEffect(() => {
		try {
			const year = Number(femaleDate.year);
			const month = Number(femaleDate.month);
			const day = Number(femaleDate.day);
			const hour = Number(femaleDate.hour);

			if (!year) {
				setFemaleLunarInfo(null);
				return;
			}

			// If full date is provided
			if (month && day && !isNaN(hour) && month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour >= 0 && hour <= 23) {
				const info = calculateLunarInfo(year, month, day, hour, 0, "female");
				setFemaleLunarInfo(info);
			} else {
				// If only year is provided
				const info = calculateYearOnlyInfo(year, "female");
				setFemaleLunarInfo(info);
			}
		} catch (e) {}
	}, [femaleDate]);

	const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const { name, value } = e.target;
		setDate((prev) => ({
			...prev,
			[name]: name === "name" ? value : value === "" ? "" : parseInt(value),
		}));
		setBaziChat([]);
	};

	const handleBaguaInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setIsBaguaAutoUpdate(false);
		const { name, value } = e.target;
		setBaguaDate((prev) => ({
			...prev,
			[name]: value === "" ? "" : parseInt(value),
		}));
	};



	const handleMaleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const { name, value } = e.target;
		setMaleDate((prev) => ({
			...prev,
			[name]: name === "name" ? value : value === "" ? "" : parseInt(value),
		}));
	};

	const handleFemaleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const { name, value } = e.target;
		setFemaleDate((prev) => ({
			...prev,
			[name]: name === "name" ? value : value === "" ? "" : parseInt(value),
		}));
	};

	let changedUpper =
		((customRemainder !== null ? customRemainder : baguaLunarInfo?.remainder) || 0) %
		8;
	let changedLower =
		((customQuotient !== null ? customQuotient : baguaLunarInfo?.finalQuotient) || 0) %
		8;

	if (baguaLunarInfo) {
		const origUpperBin = [
			...TRIGRAM_LINES[changedUpper as keyof typeof TRIGRAM_LINES].binary,
		];
		const origLowerBin = [
			...TRIGRAM_LINES[changedLower as keyof typeof TRIGRAM_LINES].binary,
		];

		const activeLines =
			toggledLines.size > 0
				? toggledLines
				: new Set([baguaLunarInfo.changingLine]);

		const newLowerBin = origLowerBin.map((val, idx) =>
			activeLines.has(idx + 1) ? (val === 1 ? 0 : 1) : val,
		);
		const newUpperBin = origUpperBin.map((val, idx) =>
			activeLines.has(idx + 4) ? (val === 1 ? 0 : 1) : val,
		);

		changedLower = getTrigramFromBinary(newLowerBin);
		changedUpper = getTrigramFromBinary(newUpperBin);
	}

	let secondChangedUpper =
		((customRemainder !== null ? customRemainder : baguaLunarInfo?.remainder) || 0) %
		8;
	let secondChangedLower =
		((customQuotient !== null ? customQuotient : baguaLunarInfo?.finalQuotient) || 0) %
		8;

	if (baguaLunarInfo) {
		const origUpperBin = [
			...TRIGRAM_LINES[secondChangedUpper as keyof typeof TRIGRAM_LINES].binary,
		];
		const origLowerBin = [
			...TRIGRAM_LINES[secondChangedLower as keyof typeof TRIGRAM_LINES].binary,
		];

		const pLines = baguaLunarInfo?.pillarLines ? new Set(baguaLunarInfo.pillarLines.map(Number)) : new Set<number>(); 

		const newLowerBin = origLowerBin.map((val, idx) =>
			pLines.has(idx + 1) ? (val === 1 ? 0 : 1) : val,
		);
		const newUpperBin = origUpperBin.map((val, idx) =>
			pLines.has(idx + 4) ? (val === 1 ? 0 : 1) : val,
		);

		secondChangedLower = getTrigramFromBinary(newLowerBin);
		secondChangedUpper = getTrigramFromBinary(newUpperBin);
	}

	const solarMainUpper = baguaLunarInfo?.solarRemainder % 8 || 0;
	const solarMainLower = baguaLunarInfo?.solarFinalQuotient % 8 || 0;
	const solarChangingLine =
		(baguaLunarInfo?.solarSum || 0) % 6 === 0
			? 6
			: (baguaLunarInfo?.solarSum || 0) % 6 || 1;
	let solarChangedUpper = solarMainUpper;
	let solarChangedLower = solarMainLower;

	if (baguaLunarInfo) {
		const origUpperBin = [
			...TRIGRAM_LINES[solarMainUpper as keyof typeof TRIGRAM_LINES].binary,
		];
		const origLowerBin = [
			...TRIGRAM_LINES[solarMainLower as keyof typeof TRIGRAM_LINES].binary,
		];

		const activeSolarLines = solarToggledLines.size > 0
			? solarToggledLines
			: new Set([solarChangingLine]);

		const newSolarLowerBin = origLowerBin.map((val, idx) =>
			activeSolarLines.has(idx + 1) ? (val === 1 ? 0 : 1) : val,
		);
		const newSolarUpperBin = origUpperBin.map((val, idx) =>
			activeSolarLines.has(idx + 4) ? (val === 1 ? 0 : 1) : val,
		);

		solarChangedLower = getTrigramFromBinary(newSolarLowerBin);
		solarChangedUpper = getTrigramFromBinary(newSolarUpperBin);
	}

	let solarSecondChangedUpper = baguaLunarInfo?.solarRemainder % 8 || 0;
	let solarSecondChangedLower = baguaLunarInfo?.solarFinalQuotient % 8 || 0;

	if (baguaLunarInfo && baguaLunarInfo.solarPillarLines) {
		const origUpperBin = [
			...TRIGRAM_LINES[solarSecondChangedUpper as keyof typeof TRIGRAM_LINES]
				.binary,
		];
		const origLowerBin = [
			...TRIGRAM_LINES[solarSecondChangedLower as keyof typeof TRIGRAM_LINES]
				.binary,
		];

		// Solar pillar lines drive the change independently of toggled lines
		const pLines = new Set((baguaLunarInfo.solarPillarLines || []).map(Number));

		const newLowerBin = origLowerBin.map((val, idx) =>
			pLines.has(idx + 1) ? (val === 1 ? 0 : 1) : val,
		);
		const newUpperBin = origUpperBin.map((val, idx) =>
			pLines.has(idx + 4) ? (val === 1 ? 0 : 1) : val,
		);

		solarSecondChangedLower = getTrigramFromBinary(newLowerBin);
		solarSecondChangedUpper = getTrigramFromBinary(newUpperBin);
	}

	const handleManualDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const { name, value } = e.target;
		setManualCastDate((prev) => ({
			...prev,
			[name]: value === "" ? "" : parseInt(value),
		}));
	};

	useEffect(() => {
		try {
			const year = Number(manualCastDate.year);
			const month = Number(manualCastDate.month);
			const day = Number(manualCastDate.day);
			const hour = Number(manualCastDate.hour);

			if (
				!year ||
				year < 1 ||
				!month ||
				month < 1 ||
				month > 12 ||
				!day ||
				day < 1 ||
				day > 31 ||
				isNaN(hour) ||
				hour < 0 ||
				hour > 23
			) {
				return;
			}

			const solarDate = Solar.fromYmdHms(year, month, day, hour || 0, 0, 0);
			const info = calculateLunarInfo(
				solarDate.getYear(),
				solarDate.getMonth(),
				solarDate.getDay(),
				hour,
				0,
				"male",
			);
			if (info) {
				setManualCastLunarInfo(info);
			}
		} catch (error) {
			console.error("Invalid manual date input", error);
		}
	}, [manualCastDate]);

	return (
		<div className="min-h-screen bg-[#F5F5ED] text-slate-900 font-sans flex flex-col selection:bg-amber-200 selection:text-black">
			<header className="px-4 sm:px-10 py-2 sm:py-3 border-b border-[#E8E7DF] bg-[#F5F5ED]/90 backdrop-blur-xl flex justify-between items-center relative overflow-hidden h-[56px] sm:h-[72px]">
					{/* Subtle Decorative Elements */}
					<div className="absolute top-0 left-1/4 w-px h-full bg-gradient-to-b from-transparent via-slate-400/10 to-transparent"></div>
					<div className="absolute top-0 right-1/4 w-px h-full bg-gradient-to-b from-transparent via-slate-400/10 to-transparent"></div>
					<div className="absolute -top-10 -right-10 w-40 h-40 bg-amber-200/20 blur-[80px] rounded-full pointer-events-none"></div>

					<div className="flex items-center gap-1 sm:gap-4 relative z-10 shrink-0">
						<h1 className="font-serif font-black tracking-tighter text-slate-900 uppercase flex items-center gap-1.5 sm:gap-2 leading-none shrink-0">
							<span className="bg-gradient-to-br from-slate-900 to-slate-700 bg-clip-text text-transparent whitespace-nowrap text-[clamp(14px,3.5vw,24px)]">
								{t("header.title")}
							</span>
							<span className="px-1.5 py-0.5 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-white text-[10px] sm:text-sm font-black transform -rotate-1 border border-white/30 shadow-sm flex-shrink-0">
								PRO
							</span>
						</h1>
					</div>

					<div className="flex items-center gap-2 sm:gap-4 relative z-10">
						{lunarInfo?.jieQi && (
							<div
								onClick={() => setShowJieQiModal(true)}
								className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 bg-white/60 backdrop-blur-md border border-white rounded-xl shadow-sm hover:shadow-lg transition-all cursor-pointer group/jieqi"
							>
								<div className="flex flex-col">
									<span className="text-[7px] uppercase font-black text-slate-400 tracking-widest leading-none mb-0.5">Tiết Khí</span>
									<span className="text-xs font-serif font-black text-amber-700">{JIE_QI_VIET[lunarInfo.jieQi] || lunarInfo.jieQi}</span>
								</div>
								<Calendar className="w-4 h-4 text-slate-400 group-hover/jieqi:text-amber-600 transition-colors" />
							</div>
						)}

						<button
							onClick={() => setShowSettings(true)}
							className="flex items-center gap-2 px-3 py-2 sm:px-5 sm:py-2.5 bg-slate-900 hover:bg-slate-800 text-amber-400 rounded-xl transition-all shadow-lg border border-slate-700 group"
						>
							<div className="relative">
								<Settings className="w-4 h-4 sm:w-5 sm:h-5 group-hover:rotate-180 transition-transform duration-700" />
								<div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-rose-500 rounded-full border border-slate-900"></div>
							</div>
							<span className="hidden sm:block text-[10px] font-black uppercase tracking-widest">API Setup</span>
							<span className="sm:hidden text-[10px] font-black">API</span>
						</button>
					</div>
				</header>

				<nav className="sticky top-0 z-40 border-b border-[#E8E7DF] bg-[#F4F4EC]/90 backdrop-blur-xl overflow-x-auto scrollbar-hide scroll-smooth shadow-sm">
					<div className="max-w-7xl mx-auto flex px-2 md:px-4 snap-x">
						{[
							{ id: "lichBatQuai", label: t("tab.lich_bat_quai") },
							{ id: "xemNgay", label: t("tab.xem_ngay") },
							{ id: "gieoQue", label: t("tab.gieo_que") },
							{ id: "honNhan", label: t("tab.hon_nhan") },
							{ id: "thaiTo", label: t("tab.thai_to") },
							{ id: "kyMon", label: t("tab.ky_mon") },
						].map((tab) => (
							<button
								key={tab.id}
								className={`flex-shrink-0 snap-start px-4 sm:px-6 py-3 text-[11px] sm:text-xs font-bold uppercase tracking-widest transition-all relative whitespace-nowrap ${activeTab === tab.id ? "text-amber-600" : "text-slate-400 hover:text-slate-600"}`}
								onClick={() => setActiveTab(tab.id as any)}
							>
								{tab.label}
								{activeTab === tab.id && (
									<div className="absolute bottom-0 left-0 w-full h-1 bg-amber-600 rounded-t-full"></div>
								)}
							</button>
						))}
					</div>
				</nav>

			<div className="hidden"></div>



			{showSettings && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
					<div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden p-6 relative">
						<h3 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
							<Settings className="w-5 h-5 text-amber-600" /> Cài Đặt Ứng Dụng
						</h3>

						<div className="space-y-4 mb-4">
							<div>
								<label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
									Gemini API Key của bạn
								</label>
								<input
									type="password"
									value={userApiKey}
									onChange={(e) => setUserApiKey(e.target.value)}
									placeholder="Nhập API Key..."
									className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200 bg-white"
								/>
								<p className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">
									Khóa này chỉ lưu trên trình duyệt của bạn. Để lấy API Key miễn phí, truy cập <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-amber-600 font-bold hover:underline">Google AI Studio</a>.
								</p>
							</div>

							<div>
								<label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
									Mã Truy Cập Hệ Thống (Nếu Có)
								</label>
								<input
									type="text"
									value={accessCode}
									onChange={(e) => setAccessCode(e.target.value)}
									placeholder="Nhập mã truy cập..."
									className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200 bg-white"
								/>
							</div>
						</div>

						{user?.email === "hodacanhduy1203@gmail.com" && (
							<button
								onClick={() => {
									setShowSettings(false);
									setShowAdmin(true);
								}}
								className="w-full mb-4 px-4 py-2 bg-rose-50 text-rose-600 font-bold rounded-xl border border-rose-100 hover:bg-rose-100 transition-colors flex items-center justify-center gap-2"
							>
								<Users className="w-4 h-4" /> QUẢN LÝ MÃ TRUY CẬP
							</button>
						)}

						<div className="flex gap-3 justify-end items-center">
							{user ? (
								<div className="flex items-center gap-2 mr-auto" title={user.email}>
									{user.photoURL && <img src={user.photoURL} alt="Avatar" className="w-6 h-6 rounded-full border border-slate-200" />}
									<span className="text-[10px] font-bold text-slate-400 truncate max-w-[80px]">{user.displayName || user.email}</span>
								</div>
							) : (
								<button
									onClick={() => signInWithPopup(auth, new GoogleAuthProvider())}
									className="mr-auto text-[10px] font-bold text-amber-600 hover:underline"
								>
									Đăng nhập
								</button>
							)}
							<button
								onClick={saveSettings}
								className="px-6 py-2.5 bg-amber-600 text-white font-bold rounded-xl hover:bg-amber-700 shadow-lg shadow-amber-200 transition-all font-serif"
							>
								LƯU CẤU HÌNH
							</button>
						</div>
					</div>
				</div>
			)}

			{showAdmin && (
				<AdminModal onClose={() => setShowAdmin(false)} />
			)}

			<main
				className={`${activeTab === "xemNgay" ? "flex" : "hidden"} flex-1 px-1 py-2 max-w-full mx-auto w-full bg-[#FDFBF7] text-slate-900 overflow-auto`}
			>
				{activeTab === "xemNgay" && <XemNgayTab onSwitchToKyMon={() => setActiveTab("kyMon")} onRequireApiKey={() => setShowSettings(true)} />}
			</main>

			<main
				className={`${activeTab === "kyMon" ? "flex" : "hidden"} flex-1 p-1 md:p-2 flex-col items-center justify-start max-w-full mx-auto w-full bg-[#FDFBF7] text-slate-900 overflow-auto`}
			>
				{activeTab === "kyMon" && <KyMonTab onRequireApiKey={() => setShowSettings(true)} />}
			</main>

			<main
				className={`${activeTab === "thaiTo" ? "flex" : "hidden"} flex-1 p-1 md:p-2 flex-col items-center justify-start max-w-full mx-auto w-full bg-[#FDFBF7] text-slate-900 overflow-auto`}
			>
				{activeTab === "thaiTo" && (
					<ThaiToTab
						date={baguaDate}
						lunarInfo={baguaLunarInfo}
						manualYear={undefined}
						onChange={handleBaguaInputChange}
						onAutoUpdateChange={setIsBaguaAutoUpdate}
						isAutoUpdate={isBaguaAutoUpdate}
						renderColoredCanChi={renderColoredCanChi}
						onRequireApiKey={() => setShowSettings(true)}
					/>
				)}
			</main>

			<main
				className={`${activeTab === "lichBatQuai" ? "flex" : "hidden"} flex-1 p-1 sm:p-2 md:p-4 flex-col xl:flex-row gap-4 max-w-7xl mx-auto w-full bg-[#FDFBF7] text-slate-900 overflow-auto`}
			>
				{activeTab === "lichBatQuai" && (
					<React.Fragment>
						{/* Left Panel: Date Table */}
						<div className="flex-[2] flex flex-col gap-4">
							<div className="bg-[#F2F2EB] border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden flex flex-col">
								{/* Header */}
								<div className="bg-gradient-to-r from-blue-50/50 to-[#FAFAFA] border-b border-blue-100/50 p-4 shrink-0 flex items-center justify-between">
									<div className="flex items-center gap-2.5">
										<div className="w-1.5 h-8 bg-gradient-to-b from-blue-400 to-blue-600 rounded-full shadow-sm"></div>
										<div className="flex flex-col">
											<h2 className="font-serif text-[16px] font-extrabold text-slate-800 uppercase tracking-wide leading-none mb-1">
												Bát Tự
											</h2>
											<div>
												{isBaguaAutoUpdate ? (
													<button
														onClick={() => setIsBaguaAutoUpdate(false)}
														className="inline-flex items-center px-3 py-0.5 rounded-full text-[9px] font-black bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm cursor-pointer hover:bg-emerald-100 transition-all uppercase tracking-widest"
														title="Đang tự động cập nhật (Nhấn để dừng)"
													>
														<div className="w-1 h-1 rounded-full bg-emerald-500 mr-1.5 animate-bounce"></div>
														Auto
													</button>
												) : (
													<button
														onClick={() => {
															setIsBaguaAutoUpdate(true);
															const now = new Date();
															setBaguaDate({
																year: now.getFullYear(),
																month: now.getMonth() + 1,
																day: now.getDate(),
																hour: now.getHours(),
																minute: now.getMinutes(),
															});
														}}
														className="inline-flex items-center px-3 py-0.5 rounded-full text-[9px] font-black bg-slate-50 text-slate-400 border border-slate-200 shadow-sm cursor-pointer hover:bg-emerald-50 hover:text-emerald-500 hover:border-emerald-100 transition-all uppercase tracking-widest"
														title="Đã dừng tự động (Nhấn để bật)"
													>
														<div className="w-1 h-1 rounded-full bg-slate-300 mr-1.5"></div>
														Manual
													</button>
												)}
											</div>
										</div>
									</div>
									<div className="flex flex-col items-end gap-1">
										<div className="text-[11px] font-medium text-slate-400 uppercase tracking-widest flex items-center gap-2">
											Tổng Âm:{" "}
											<span className="text-lg font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100/50 shrink-0 shadow-sm">
												{baguaLunarInfo?.sum || 0}
											</span>
										</div>
										<div className="text-[11px] font-medium text-slate-400 uppercase tracking-widest flex items-center gap-2">
											Tổng Dương:{" "}
											<span className="text-lg font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100/50 shrink-0 shadow-sm">
												{baguaLunarInfo?.solarSum || 0}
											</span>
										</div>
									</div>
								</div>

								{/* Table Content */}
								<div className="p-0">
									<table className="w-full text-left border-collapse table-fixed">
										<thead>
											<tr className="bg-slate-50/50 border-b border-slate-100">
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[10%]">
													Trụ
												</th>
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[22%]">
													Dương
												</th>
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[8%]">
													Âm
												</th>
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[16%]">
													Can Chi
												</th>
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[8%]">
													Hóa
												</th>
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[13%]">
													Ngũ Hành
												</th>
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[11%]">
													Phi Cung
												</th>
												<th className="py-2 md:py-4 px-0.5 font-bold text-[8px] sm:text-[10px] md:text-[12px] uppercase tracking-widest text-slate-400 text-center w-[12%]">
													Sinh Cung
												</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-slate-100/80">
											{/* Row: Year */}
											<tr className="hover:bg-slate-50/50 transition-colors group">
												<td className="py-2.5 md:py-5 px-1 sm:px-2 text-center w-12 sm:w-16 md:w-24">
													<div className="bg-slate-100 text-slate-500 text-[9px] sm:text-[11px] md:text-[13px] font-bold uppercase tracking-widest py-1 md:py-2 px-1 rounded-md group-hover:bg-blue-100 group-hover:text-blue-700 transition-colors">
														Năm
													</div>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1">
													<input
														type="number"
														name="year"
														value={baguaDate.year}
														onChange={handleBaguaInputChange}
														className="w-full bg-[#EAEADF] border border-slate-200 hover:border-blue-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-md text-slate-700 text-xs md:text-sm py-1.5 md:py-2.5 px-0.5 sm:px-1 font-mono font-bold outline-none text-center transition-all shadow-sm"
													/>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-xs md:text-sm font-mono font-medium text-slate-500 bg-slate-50/30">
													{baguaLunarInfo?.lunarYear}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[10px] sm:text-[12px] md:text-[14px] font-bold whitespace-nowrap bg-amber-50/30 group-hover:bg-amber-100/40 transition-colors rounded-sm">
													{renderColoredCanChi(baguaLunarInfo?.lunarYearName)}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-medium text-slate-400">
													Kị
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[11px] sm:text-[13px] md:text-[15px] font-semibold text-slate-600 whitespace-nowrap">
													{baguaLunarInfo?.yearMang}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-blue-600 whitespace-nowrap bg-blue-50/30">
													{baguaLunarInfo?.yearPhiCung}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-emerald-600 whitespace-nowrap bg-emerald-50/30">
													{baguaLunarInfo?.yearSinhCung}
												</td>
											</tr>

											{/* Row: Month */}
											<tr className="hover:bg-slate-50/50 transition-colors group">
												<td className="py-2.5 md:py-5 px-1 sm:px-2 text-center">
													<div className="bg-slate-100 text-slate-500 text-[9px] sm:text-[11px] md:text-[13px] font-bold uppercase tracking-widest py-1 md:py-2 px-1 rounded-md group-hover:bg-blue-100 group-hover:text-blue-700 transition-colors">
														Tháng
													</div>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1">
													<input
														type="number"
														name="month"
														min="1"
														max="12"
														value={baguaDate.month}
														onChange={handleBaguaInputChange}
														className="w-full bg-[#EAEADF] border border-slate-200 hover:border-blue-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-md text-slate-700 text-xs md:text-sm py-1.5 md:py-2.5 px-0.5 sm:px-1 font-mono font-bold outline-none text-center transition-all shadow-sm"
													/>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-xs md:text-sm font-mono font-medium text-slate-500 bg-slate-50/30">
													{baguaLunarInfo?.lunarMonth}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[10px] sm:text-[12px] md:text-[14px] font-bold whitespace-nowrap bg-amber-50/30 group-hover:bg-amber-100/40 transition-colors rounded-sm">
													{renderColoredCanChi(baguaLunarInfo?.lunarMonthName)}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-medium text-slate-400">
													Khoa
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[11px] sm:text-[13px] md:text-[15px] font-semibold text-slate-600 whitespace-nowrap">
													{baguaLunarInfo?.monthMang}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-blue-600 whitespace-nowrap bg-blue-50/30">
													{baguaLunarInfo?.monthPhiCung}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-emerald-600 whitespace-nowrap bg-emerald-50/30">
													{baguaLunarInfo?.monthSinhCung}
												</td>
											</tr>

											{/* Row: Day */}
											<tr className="hover:bg-slate-50/50 transition-colors group">
												<td className="py-2.5 md:py-5 px-1 sm:px-2 text-center">
													<div className="bg-slate-100 text-slate-500 text-[9px] sm:text-[11px] md:text-[13px] font-bold uppercase tracking-widest py-1 md:py-2 px-1 rounded-md group-hover:bg-blue-100 group-hover:text-blue-700 transition-colors">
														Ngày
													</div>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1">
													<input
														type="number"
														name="day"
														min="1"
														max="31"
														value={baguaDate.day}
														onChange={handleBaguaInputChange}
														className="w-full bg-[#EAEADF] border border-slate-200 hover:border-blue-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-md text-slate-700 text-xs md:text-sm py-1.5 md:py-2.5 px-0.5 sm:px-1 font-mono font-bold outline-none text-center transition-all shadow-sm"
													/>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-xs md:text-sm font-mono font-medium text-slate-500 bg-slate-50/30">
													{baguaLunarInfo?.lunarDay}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center whitespace-nowrap bg-amber-50/30 group-hover:bg-amber-100/40 transition-colors rounded-sm">
													<div className="text-[10px] sm:text-[12px] md:text-[14px] font-bold">
														{renderColoredCanChi(baguaLunarInfo?.lunarDayName)}
													</div>
													{baguaLunarInfo?.dayTruc && (
														<div className="text-[9px] md:text-[11px] font-black tracking-tight text-rose-600 mt-0.5">
															TRỰC {baguaLunarInfo?.dayTruc?.toUpperCase()}
														</div>
													)}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-medium text-slate-400">
													Quyền
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[11px] sm:text-[13px] md:text-[15px] font-semibold text-slate-600 whitespace-nowrap">
													{baguaLunarInfo?.dayMang}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-blue-600 whitespace-nowrap bg-blue-50/30">
													{baguaLunarInfo?.dayPhiCung}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-emerald-600 whitespace-nowrap bg-emerald-50/30">
													{baguaLunarInfo?.daySinhCung}
												</td>
											</tr>

											{/* Row: Hour */}
											<tr className="hover:bg-slate-50/50 transition-colors group">
												<td className="py-2.5 md:py-5 px-1 sm:px-2 text-center">
													<div className="bg-amber-100 text-amber-700 text-[9px] sm:text-[11px] md:text-[13px] font-bold uppercase tracking-widest py-1 md:py-2 px-1 rounded-md group-hover:bg-amber-200 transition-colors shadow-sm">
														Giờ
													</div>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1">
													<div className="flex items-center gap-1">
														<input
															type="number"
															name="hour"
															min="0"
															max="23"
															value={baguaDate.hour}
															onChange={handleBaguaInputChange}
															className="w-full bg-[#EAEADF] border border-slate-200 hover:border-blue-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-md text-slate-700 text-xs md:text-sm py-1.5 md:py-2.5 px-0.5 sm:px-1 font-mono font-bold outline-none text-center transition-all shadow-sm"
															placeholder="Giờ"
														/>
														<span className="text-slate-400 font-bold">:</span>
														<input
															type="number"
															name="minute"
															min="0"
															max="59"
															value={baguaDate.minute}
															onChange={handleBaguaInputChange}
															className="w-full bg-[#EAEADF] border border-slate-200 hover:border-blue-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-md text-slate-700 text-xs md:text-sm py-1.5 md:py-2.5 px-0.5 sm:px-1 font-mono font-bold outline-none text-center transition-all shadow-sm"
															placeholder="Phút"
														/>
													</div>
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-xs md:text-sm font-mono font-medium text-slate-500 bg-slate-50/30">
													{baguaLunarInfo?.lunarHourIndex}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[10px] sm:text-[12px] md:text-[14px] font-bold whitespace-nowrap bg-amber-50/30 group-hover:bg-amber-100/40 transition-colors rounded-sm">
													{renderColoredCanChi(baguaLunarInfo?.lunarHourName)}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-medium text-slate-400">
													Lộc
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[11px] sm:text-[13px] md:text-[15px] font-semibold text-slate-600 whitespace-nowrap">
													{baguaLunarInfo?.hourMang}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-blue-600 whitespace-nowrap bg-blue-50/30">
													{baguaLunarInfo?.hourPhiCung}
												</td>
												<td className="py-2.5 md:py-5 px-0.5 sm:px-1 text-center text-[12px] sm:text-[14px] md:text-[16px] font-semibold text-emerald-600 whitespace-nowrap bg-emerald-50/30">
													{baguaLunarInfo?.hourSinhCung}
												</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>
						</div>

						{/* Right Panel: Trigram Result */}
						<div className="flex-1 lg:max-w-none w-full bg-[#F2F2EB] border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden flex flex-col">
							{/* Header area */}
							<div className="bg-gradient-to-r from-amber-50/50 to-orange-50/30 border-b border-amber-100/50 p-4 lg:p-6 shrink-0 flex items-center justify-between">
								<div className="flex items-center gap-2.5">
									<div className="w-1.5 h-6 lg:h-10 bg-gradient-to-b from-amber-400 to-amber-600 rounded-full shadow-sm"></div>
									<h2 className="font-serif text-[17px] md:text-[22px] lg:text-[26px] font-extrabold text-slate-800 uppercase tracking-wide">
										Bản Quẻ Lập
									</h2>
								</div>
							</div>

							<div className="py-4 px-1 sm:p-5 md:p-8 lg:p-10 flex-1 flex flex-col items-center overflow-y-auto">
								{baguaLunarInfo ? (
									<div className="w-full max-w-lg md:max-w-5xl lg:max-w-7xl mx-auto flex flex-col">
										{/* Four Pillars */}
										<div className="grid grid-cols-4 divide-x divide-slate-100 bg-slate-50/60 border border-slate-200/60 rounded-xl w-full shadow-sm mb-3 md:mb-6 overflow-hidden">
											<div className="flex flex-col items-center py-3 md:py-6 px-1 hover:bg-[#F2F2EB] transition-colors">
												<div className="text-[9.5px] md:text-[14px] lg:text-[16px] text-slate-400 uppercase tracking-widest mb-1">
													Năm
												</div>
												<div className="text-xs md:text-[20px] lg:text-[24px] font-black text-amber-700 uppercase tracking-wider text-center">
													{baguaLunarInfo?.lunarYearName}
												</div>
											</div>
											<div className="flex flex-col items-center py-3 md:py-6 px-1 hover:bg-[#F2F2EB] transition-colors">
												<div className="text-[9.5px] md:text-[14px] lg:text-[16px] text-slate-400 uppercase tracking-widest mb-1">
													Tháng
												</div>
												<div className="text-xs md:text-[20px] lg:text-[24px] font-black text-amber-700 uppercase tracking-wider text-center">
													{baguaLunarInfo?.lunarMonthName}
												</div>
											</div>
											<div className="flex flex-col items-center py-3 md:py-6 px-1 hover:bg-[#F2F2EB] transition-colors border-b-2 border-transparent">
												<div className="text-[9.5px] md:text-[14px] lg:text-[16px] text-slate-400 uppercase tracking-widest mb-1">
													Ngày
												</div>
												<div className="text-xs md:text-[20px] lg:text-[24px] font-black text-amber-700 uppercase tracking-wider text-center">
													{baguaLunarInfo?.lunarDayName}
												</div>
											</div>
											<div className="flex flex-col items-center py-3 md:py-6 px-1 bg-amber-50/50 hover:bg-amber-50 transition-colors">
												<div className="text-[9.5px] md:text-[14px] lg:text-[16px] text-amber-600/70 uppercase tracking-widest mb-1">
													Giờ (Lập Quẻ)
												</div>
												<div className="text-xs md:text-[20px] lg:text-[24px] font-black text-amber-800 uppercase tracking-wider text-center">
													{baguaLunarInfo?.lunarHourName}
												</div>
											</div>
										</div>

										<div className="w-full border-t border-slate-100 flex flex-col items-center">
											<div className="text-[12px] md:text-[16px] lg:text-[18px] font-bold uppercase tracking-widest text-blue-600 mb-1 md:mb-4 text-center mt-1 md:mt-4 bg-blue-50 px-3 py-1 lg:px-6 lg:py-2 rounded-lg border border-blue-100 shadow-sm inline-block">
												Quẻ Lập Tiên Thiên - Âm Lịch (Tổng {baguaLunarInfo?.sum})
											</div>
											<div className="flex flex-row gap-0.5 sm:gap-1 md:gap-3 justify-center items-stretch w-full mb-4 md:mb-8">
												{(() => {
													const mainUpper =
														(customRemainder !== null
															? customRemainder
															: baguaLunarInfo?.remainder) % 8;
													const mainLower =
														(customQuotient !== null
															? customQuotient
															: baguaLunarInfo?.finalQuotient) % 8;
													const mainPalaceInfo = getPalaceInfo(
														mainUpper,
														mainLower,
													);

													return (
														<>
															<HexagramDisplay
																upper={mainUpper}
																lower={mainLower}
																title="Quẻ Chính"
																interactive={false}
																dayChi={
																	baguaLunarInfo?.lunarDayName?.split(" ")[1] ?? ""
																}
																changingLine={baguaLunarInfo.changingLine}
																showStems={true}
															/>

															<HexagramDisplay
																upper={changedUpper}
																lower={changedLower}
																title="Quẻ Biến (Tương Lai)"
																isChangedView={true}
																palaceUpper={mainPalaceInfo.palace}
																palaceLower={mainPalaceInfo.palace}
																forcedPalaceElement={
																	mainPalaceInfo.palaceElement
																}
																withLucThuSpace={!!baguaLunarInfo?.lunarDayName}
																showStems={true}
															/>
														</>
													);
												})()}
											</div>
										</div>

										{/* Second Set: Pillar-based */}
										<div className="w-full mt-2 pt-2 border-t border-slate-100">
											<div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1 text-center">
												Biến Quẻ Theo Từng Trụ (Tính từ số dư chia 6 của Năm,
												Tháng, Ngày, Giờ, Tổng Âm)
											</div>
											<div className="flex flex-row gap-0.5 sm:gap-1 md:gap-2 justify-center items-stretch w-full mb-4">
												{(() => {
													const mainUpper =
														(customRemainder !== null
															? customRemainder
															: baguaLunarInfo?.remainder) % 8;
													const mainLower =
														(customQuotient !== null
															? customQuotient
															: baguaLunarInfo?.finalQuotient) % 8;
													const mainPalaceInfo = getPalaceInfo(
														mainUpper,
														mainLower,
													);

													return (
														<>
															<HexagramDisplay
																upper={mainUpper}
																lower={mainLower}
																title="Quẻ Chính"
																dayChi={
																	baguaLunarInfo?.lunarDayName?.split(" ")[1] ?? ""
																}
																movingLines={
																	baguaLunarInfo?.pillarLines ? new Set(baguaLunarInfo.pillarLines) : undefined
																}
																showStems={true}
															/>

															<HexagramDisplay
																upper={secondChangedUpper}
																lower={secondChangedLower}
																title="Quẻ Biến (Tứ Trụ)"
																isChangedView={true}
																palaceUpper={mainPalaceInfo.palace}
																palaceLower={mainPalaceInfo.palace}
																forcedPalaceElement={
																	mainPalaceInfo.palaceElement
																}
																withLucThuSpace={!!baguaLunarInfo?.lunarDayName}
																showStems={true}
															/>
														</>
													);
												})()}
											</div>
										</div>

										<div className="w-full border-t border-slate-100 flex flex-col items-center">
											<div className="text-[12px] md:text-[16px] lg:text-[18px] font-bold uppercase tracking-widest text-rose-600 mb-1 md:mb-4 text-center mt-1 md:mt-4 bg-rose-50 px-3 py-1 lg:px-6 lg:py-2 rounded-lg border border-rose-100 shadow-sm inline-block">
												Quẻ Lập Tiên Thiên - Dương Lịch (Tổng{" "}
												{baguaLunarInfo?.solarSum})
											</div>
											<div className="flex flex-row gap-0.5 sm:gap-1 md:gap-3 justify-center items-stretch w-full mb-4 md:mb-8">
												<HexagramDisplay
													upper={solarMainUpper}
													lower={solarMainLower}
													title="Quẻ Chính"
													interactive={false}
													dayChi={baguaLunarInfo?.lunarDayName?.split(" ")[1] ?? ""}
													changingLine={solarChangingLine}
													showStems={true}
												/>
												{(() => {
													const mainPalaceInfo = getPalaceInfo(
														solarMainUpper,
														solarMainLower,
													);
													return (
														<HexagramDisplay
															upper={solarChangedUpper}
															lower={solarChangedLower}
															title="Quẻ Biến"
															isChangedView={true}
															palaceUpper={mainPalaceInfo.palace}
															palaceLower={mainPalaceInfo.palace}
															forcedPalaceElement={mainPalaceInfo.palaceElement}
															withLucThuSpace={!!baguaLunarInfo?.lunarDayName}
															showStems={true}
														/>
													);
												})()}
											</div>

											<div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1 text-center">
												Biến Quẻ Theo Từng Trụ Tiên Thiên (Số dư chia 6 của Năm,
												Tháng, Ngày, Giờ, Phút, Tổng Dương)
											</div>
											<div className="flex flex-row gap-0.5 sm:gap-1 md:gap-2 justify-center items-stretch w-full mb-4">
												{(() => {
													const mainPalaceInfo = getPalaceInfo(
														solarMainUpper,
														solarMainLower,
													);
													return (
														<>
															<HexagramDisplay
																upper={solarMainUpper}
																lower={solarMainLower}
																title="Quẻ Chính"
																dayChi={
																	baguaLunarInfo?.lunarDayName?.split(" ")[1] ?? ""
																}
																movingLines={
																	baguaLunarInfo?.solarPillarLines ? new Set(baguaLunarInfo.solarPillarLines) : undefined
																}
																showStems={true}
															/>
															<HexagramDisplay
																upper={solarSecondChangedUpper}
																lower={solarSecondChangedLower}
																title="Quẻ Biến (Lục Trụ)"
																isChangedView={true}
																palaceUpper={mainPalaceInfo.palace}
																palaceLower={mainPalaceInfo.palace}
																forcedPalaceElement={
																	mainPalaceInfo.palaceElement
																}
																withLucThuSpace={!!baguaLunarInfo?.lunarDayName}
																showStems={true}
															/>
														</>
													);
												})()}
											</div>
										</div>

										{/* Auto Analysis Block */}
										{(isAutoAnalyzing || autoLichAnalysis) && (
											<div className="w-full mb-6 p-4 border border-blue-100/80 bg-gradient-to-b from-blue-50/80 to-white rounded-xl relative shadow-sm">
												<div className="flex items-center justify-between gap-2 mb-2">
													<div className="flex items-center gap-2">
														<div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div>
														<div className="text-[10px] font-bold uppercase tracking-widest text-blue-800">
															Thông điệp Giờ Hiện Tại
														</div>
													</div>
													<button 
														onClick={() => setAutoLichAnalysis("")}
														disabled={isAutoAnalyzing}
														className="p-1 hover:bg-blue-100 rounded-md transition-colors text-blue-600 disabled:opacity-30"
														title="Cập nhật thông điệp"
													>
														<RefreshCw className={`w-3 h-3 ${isAutoAnalyzing ? 'animate-spin' : ''}`} />
													</button>
												</div>
												{isAutoAnalyzing ? (
													<div className="flex items-center justify-center py-4 gap-2 text-blue-500/80 text-xs font-bold animate-pulse">
														<svg
															className="animate-spin h-4 w-4"
															xmlns="http://www.w3.org/2000/svg"
															fill="none"
															viewBox="0 0 24 24"
														>
															<circle
																className="opacity-25"
																cx="12"
																cy="12"
																r="10"
																stroke="currentColor"
																strokeWidth="4"
															></circle>
															<path
																className="opacity-75"
																fill="currentColor"
																d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
															></path>
														</svg>
														Đang cảm nhận trường năng lượng...
													</div>
												) : (
													<div className="text-[13px] text-slate-700 font-medium markdown-body relative">
														<Markdown>{autoLichAnalysis}</Markdown>
													</div>
												)}
											</div>
										)}

										<div className="flex-1"></div>
									</div>
								) : (
									<div className="flex items-center justify-center h-full w-full text-slate-400 font-medium text-sm">
										Vui lòng nhập liệu để lập quẻ
									</div>
								)}
							</div>
						</div>
					</React.Fragment>
				)}
			</main>

			<main
				className={`${activeTab === "gieoQue" ? "flex" : "hidden"} flex-1 p-2 md:p-4 flex-col md:flex-row items-stretch justify-start max-w-7xl mx-auto w-full gap-4 text-slate-900 my-4`}
			>
				{activeTab === "gieoQue" && (
					<React.Fragment>
						<div className="w-full md:w-[260px] bg-white rounded-2xl md:rounded-3xl p-3 md:p-5 shadow-lg shadow-slate-200/50 border border-slate-100 flex flex-row md:flex-col gap-2 md:gap-3 flex-shrink-0 min-h-fit md:h-fit md:sticky md:top-4 overflow-x-auto scrollbar-hide z-20">
							<div className="hidden md:flex items-center gap-3 border-b border-slate-100 pb-4 mb-2">
								<div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-inner">
									<Menu className="w-4 h-4 text-white" />
								</div>
								<h3 className="font-bold text-slate-800 uppercase tracking-widest text-[15px]">
									Danh Mục
								</h3>
							</div>

							<button
								onClick={() => {
									setGieoQueMode("thuCong");
									setManualLines([true, true, true, true, true, true]);
									setManualMovingLines(new Set());
									setManualIsCast(false);
									setGieoQueAnalysis("");
									setGieoQueQuestion("");
								}}
								className={`flex-shrink-0 flex items-center justify-center md:justify-start gap-2 md:gap-3 px-3 py-2.5 md:px-4 md:py-3.5 rounded-xl md:rounded-2xl font-bold text-[13px] md:text-sm transition-all group ${gieoQueMode === "thuCong" ? "bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/20 md:translate-x-1" : "bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-700 md:hover:translate-x-1"}`}
							>
								<div
									className={`hidden md:flex w-8 h-8 rounded-xl items-center justify-center transition-colors ${gieoQueMode === "thuCong" ? "bg-white/20" : "bg-white shadow-sm group-hover:bg-amber-100"}`}
								>
									<Hand
										className={`w-4 h-4 ${gieoQueMode === "thuCong" ? "text-white" : "text-slate-400 group-hover:text-amber-600"}`}
									/>
								</div>
								<Hand
									className={`w-4 h-4 md:hidden ${gieoQueMode === "thuCong" ? "text-white" : "text-slate-500"}`}
								/>
								Thủ Công
							</button>
							<button
								onClick={() => {
									setGieoQueMode("linhUng");
									setLinhUngLines([]);
									setLinhUngDateInfo(null);
									setLinhUngShowMain(false);
									setLinhUngShowChanged(false);
									setGieoQueAnalysis("");
									setGieoQueQuestion("");
								}}
								className={`flex-shrink-0 flex items-center justify-center md:justify-start gap-2 md:gap-3 px-3 py-2.5 md:px-4 md:py-3.5 rounded-xl md:rounded-2xl font-bold text-[13px] md:text-sm transition-all group ${gieoQueMode === "linhUng" ? "bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/20 md:translate-x-1" : "bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-700 md:hover:translate-x-1"}`}
							>
								<div
									className={`hidden md:flex w-8 h-8 rounded-xl items-center justify-center transition-colors ${gieoQueMode === "linhUng" ? "bg-white/20" : "bg-white shadow-sm group-hover:bg-amber-100"}`}
								>
									<Sparkles
										className={`w-4 h-4 ${gieoQueMode === "linhUng" ? "text-white" : "text-slate-400 group-hover:text-amber-600"}`}
									/>
								</div>
								<Sparkles
									className={`w-4 h-4 md:hidden ${gieoQueMode === "linhUng" ? "text-white" : "text-slate-500"}`}
								/>
								Linh Ứng
							</button>
							<button
								onClick={() => {
									setGieoQueMode("yNghia");
									setSelectedLookupHex(null);
									setGieoQueAnalysis("");
									setGieoQueQuestion("");
								}}
								className={`flex-shrink-0 flex items-center justify-center md:justify-start gap-2 md:gap-3 px-3 py-2.5 md:px-4 md:py-3.5 rounded-xl md:rounded-2xl font-bold text-[13px] md:text-sm transition-all group ${gieoQueMode === "yNghia" ? "bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/20 md:translate-x-1" : "bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-700 md:hover:translate-x-1"}`}
							>
								<div
									className={`hidden md:flex w-8 h-8 rounded-xl items-center justify-center transition-colors ${gieoQueMode === "yNghia" ? "bg-white/20" : "bg-white shadow-sm group-hover:bg-amber-100"}`}
								>
									<Book
										className={`w-4 h-4 ${gieoQueMode === "yNghia" ? "text-white" : "text-slate-400 group-hover:text-amber-600"}`}
									/>
								</div>
								<Book
									className={`w-4 h-4 md:hidden ${gieoQueMode === "yNghia" ? "text-white" : "text-slate-500"}`}
								/>
								Ý Nghĩa Quẻ
							</button>
						</div>

						<div className="flex-1 w-full bg-white p-3 md:p-8 rounded-2xl md:rounded-3xl shadow-lg shadow-slate-200/50 border border-slate-100 flex flex-col items-center justify-start min-h-[500px]">
							{gieoQueMode === "thuCong" && (
								<>
									<h2 className="text-lg md:text-xl font-black text-slate-800 uppercase tracking-widest mb-2">
										Gieo Quẻ Thủ Công
									</h2>
									<p className="text-xs md:text-sm text-slate-500 mb-8 text-center max-w-lg">
										Nhấp vào thanh hào để đổi Âm/Dương. Nhấp vào nút "Động" bên
										cạnh để đánh dấu hào động (thành màu đỏ). Sau khi hoàn tất,
										bấm "Lập Quẻ".
									</p>

									<div className="w-full max-w-2xl mx-auto flex flex-col items-center">
										{!manualIsCast && (
											<div className="flex flex-col gap-2 w-full max-w-[260px] items-center justify-center min-h-[300px] bg-slate-50/50 rounded-xl p-4 sm:p-6 border border-slate-200">
												{[5, 4, 3, 2, 1, 0].map((idx) => {
													const lineNum = idx + 1;
													const isYang = manualLines[idx];
													const isMoving = manualMovingLines.has(lineNum);
													return (
														<div
															key={lineNum}
															className="flex items-center gap-3 w-full group"
														>
															<span className="text-xs font-bold text-slate-500 w-12 text-right uppercase tracking-widest">
																Hào {lineNum}
															</span>

															<div
																className="flex-1 h-2.5 md:h-3 flex items-center justify-center cursor-pointer transition-transform group-hover:scale-[1.02]"
																onClick={() => {
																	setManualLines((prev) => {
																		const n = [...prev];
																		n[idx] = !n[idx];
																		return n;
																	});
																}}
															>
																{isYang ? (
																	<div
																		className={`h-full w-full shadow-sm transition-colors ${isMoving ? "bg-red-500" : "bg-slate-800"}`}
																	></div>
																) : (
																	<div className="h-full w-full flex justify-between">
																		<div
																			className={`h-full w-[45%] shadow-sm transition-colors ${isMoving ? "bg-red-500" : "bg-slate-800"}`}
																		></div>
																		<div
																			className={`h-full w-[45%] shadow-sm transition-colors ${isMoving ? "bg-red-500" : "bg-slate-800"}`}
																		></div>
																	</div>
																)}
															</div>

															<button
																onClick={() => {
																	setManualMovingLines((prev) => {
																		const n = new Set(prev);
																		if (n.has(lineNum)) n.delete(lineNum);
																		else n.add(lineNum);
																		return n;
																	});
																}}
																className={`w-14 h-6 rounded-md text-[10px] font-bold uppercase transition-colors shadow-sm ${isMoving ? "bg-red-500 text-white" : "bg-slate-200 text-slate-500 hover:bg-slate-300"}`}
															>
																{isMoving ? "Động" : "Tĩnh"}
															</button>
														</div>
													);
												})}

												<div className="flex gap-3 w-full mt-6">
													<button
														onClick={() => setManualIsCast(true)}
														className="flex-1 py-3 bg-amber-600 text-white font-black uppercase text-sm rounded-xl shadow-lg hover:bg-amber-700 transition-all"
													>
														Lập Quẻ
													</button>
													<button
														onClick={() => {
															setManualLines([
																true,
																true,
																true,
																true,
																true,
																true,
															]);
															setManualMovingLines(new Set());
														}}
														className="px-4 py-3 bg-slate-200 text-slate-600 font-bold uppercase text-xs rounded-xl shadow-sm hover:bg-slate-300 transition-all"
													>
														Làm Mới
													</button>
												</div>
											</div>
										)}

										{manualIsCast &&
											(() => {
												const mainBinary = manualLines.map((v) => (v ? 1 : 0));
												const currentMoving = manualMovingLines;
												const changedBinary = manualLines.map((v, idx) => {
													const isMoving = currentMoving.has(idx + 1);
													if (isMoving) return v ? 0 : 1;
													return v ? 1 : 0;
												});

												const qMainLower = getTrigramFromBinary(
													mainBinary.slice(0, 3),
												);
												const qMainUpper = getTrigramFromBinary(
													mainBinary.slice(3, 6),
												);
												const qChangedLower = getTrigramFromBinary(
													changedBinary.slice(0, 3),
												);
												const qChangedUpper = getTrigramFromBinary(
													changedBinary.slice(3, 6),
												);

												const mainPalaceInfo = getPalaceInfo(
													qMainUpper,
													qMainLower,
												);

												return (
													<div className="flex flex-col items-center w-full max-w-4xl content-start">
														<div className="flex w-full justify-start mb-6">
															<button
																onClick={() => {
																	setManualIsCast(false);
																	setManualToggledLines(new Set());
																}}
																className="px-4 py-2 bg-slate-100 text-slate-600 font-bold text-xs rounded-full hover:bg-slate-200 transition-all flex items-center gap-2"
															>
																← Biên tập lại quẻ
															</button>
														</div>

														{/* Date Inputs & Can Chi Info */}
														<div className="w-full bg-white border border-slate-200 rounded-2xl shadow-sm mb-8 overflow-hidden">
															<div className="bg-slate-50 border-b border-slate-100 px-4 py-3 flex items-center justify-center gap-2">
																<div className="w-2 h-2 rounded-full bg-amber-500"></div>
																<h3 className="text-xs font-bold uppercase tracking-widest text-slate-700">
																	Thời Điểm Lập Quẻ
																</h3>
																<div className="w-2 h-2 rounded-full bg-amber-500"></div>
															</div>
															<div className="p-4 sm:p-5">
																<div className="grid grid-cols-4 gap-2 sm:gap-4 w-full">
																	{/* Giờ */}
																	<div className="flex flex-col gap-2">
																		<label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																			Giờ
																		</label>
																		<input
																			type="number"
																			name="hour"
																			value={manualCastDate.hour}
																			onChange={handleManualDateChange}
																			className="w-full bg-slate-50 border border-slate-200 rounded-xl px-1 py-1.5 sm:py-2 text-xs sm:text-sm text-center font-mono font-bold text-slate-700 hover:border-amber-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none transition-all shadow-inner"
																		/>
																		{manualCastLunarInfo ? (
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 px-1 rounded-xl border border-amber-200/50 min-h-[36px] flex items-center justify-center">
																				{manualCastLunarInfo.lunarHourName}
																			</div>
																		) : (
																			<div className="h-[36px]"></div>
																		)}
																	</div>
																	{/* Ngày */}
																	<div className="flex flex-col gap-2">
																		<label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																			Ngày
																		</label>
																		<input
																			type="number"
																			name="day"
																			value={manualCastDate.day}
																			onChange={handleManualDateChange}
																			className="w-full bg-slate-50 border border-slate-200 rounded-xl px-1 py-1.5 sm:py-2 text-xs sm:text-sm text-center font-mono font-bold text-slate-700 hover:border-amber-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none transition-all shadow-inner"
																		/>
																		{manualCastLunarInfo ? (
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 px-1 rounded-xl border border-amber-200/50 min-h-[36px] flex items-center justify-center">
																				{manualCastLunarInfo.lunarDayName}
																			</div>
																		) : (
																			<div className="h-[36px]"></div>
																		)}
																	</div>
																	{/* Tháng */}
																	<div className="flex flex-col gap-2">
																		<label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																			Tháng
																		</label>
																		<input
																			type="number"
																			name="month"
																			value={manualCastDate.month}
																			onChange={handleManualDateChange}
																			className="w-full bg-slate-50 border border-slate-200 rounded-xl px-1 py-1.5 sm:py-2 text-xs sm:text-sm text-center font-mono font-bold text-slate-700 hover:border-amber-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none transition-all shadow-inner"
																		/>
																		{manualCastLunarInfo ? (
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 px-1 rounded-xl border border-amber-200/50 min-h-[36px] flex items-center justify-center">
																				{manualCastLunarInfo.lunarMonthName}
																			</div>
																		) : (
																			<div className="h-[36px]"></div>
																		)}
																	</div>
																	{/* Năm */}
																	<div className="flex flex-col gap-2">
																		<label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																			Năm
																		</label>
																		<input
																			type="number"
																			name="year"
																			value={manualCastDate.year}
																			onChange={handleManualDateChange}
																			className="w-full bg-slate-50 border border-slate-200 rounded-xl px-1 py-1.5 sm:py-2 text-xs sm:text-sm text-center font-mono font-bold text-slate-700 hover:border-amber-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none transition-all shadow-inner"
																		/>
																		{manualCastLunarInfo ? (
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 px-1 rounded-xl border border-amber-200/50 min-h-[36px] flex items-center justify-center">
																				{manualCastLunarInfo.lunarYearName}
																			</div>
																		) : (
																			<div className="h-[36px]"></div>
																		)}
																	</div>
																</div>
															</div>
														</div>

														<div className="flex flex-row justify-center items-stretch gap-2 sm:gap-4 w-full mb-6 overflow-x-auto pb-2 custom-scrollbar">
															<HexagramDisplay
																upper={qMainUpper}
																lower={qMainLower}
																title="Quẻ Chính"
																interactive={true}
																onLineClick={(lineNum) => {
																	setManualMovingLines((prev) => {
																		const n = new Set(prev);
																		if (n.has(lineNum)) n.delete(lineNum);
																		else n.add(lineNum);
																		return n;
																	});
																}}
																movingLines={currentMoving}
																dayChi={
																	manualCastLunarInfo?.lunarDayName?.split(
																		" ",
																	)[1]
																}
																showStems={true}
																narrowWidth={false}
															/>
															{currentMoving.size > 0 && (
																<HexagramDisplay
																	upper={qChangedUpper}
																	lower={qChangedLower}
																	title="Quẻ Biến/Hỗ"
																	movingLines={currentMoving}
																	forcedPalaceElement={
																		mainPalaceInfo.palaceElement
																	}
																	withLucThuSpace={!!manualCastLunarInfo}
																	showStems={true}
																	narrowWidth={false}
																	isChangedView={true}
																/>
															)}
														</div>
													</div>
												);
											})()}
									</div>
								</>
							)}

							{gieoQueMode === "linhUng" && (
								<div className="flex flex-col items-center w-full">
									<h2 className="text-lg md:text-xl font-black text-slate-800 uppercase tracking-widest mb-2">
										Gieo Quẻ Linh Ứng
									</h2>
									<p className="text-xs md:text-sm text-slate-500 mb-8 text-center max-w-lg">
										Chỉ cần giữ tâm thanh tịnh, niệm câu hỏi trong đầu và bấm
										nút một lần duy nhất. Đất trời sẽ cộng hưởng để lập ngay cho
										bạn một Lục Hào Phệ khuyết thông qua trường năng lượng.
									</p>

									{linhUngLines.length === 0 ? (
										<button
											onClick={() => {
												const lines = [];
												for (let i = 0; i < 6; i++) {
													const heads = [
														Math.random() > 0.5,
														Math.random() > 0.5,
														Math.random() > 0.5,
													].filter((c) => c).length;
													if (heads === 0) lines.push(9);
													else if (heads === 1) lines.push(8);
													else if (heads === 2) lines.push(7);
													else lines.push(6);
												}
												setLinhUngLines(lines);

												// Lấy ngày giờ hiện tại
												const now = new Date();
												const solarDate = Solar.fromYmdHms(
													now.getFullYear(),
													now.getMonth() + 1,
													now.getDate(),
													now.getHours() || 0,
													0,
													0,
												);
												const info = calculateLunarInfo(
													solarDate.getYear(),
													solarDate.getMonth(),
													solarDate.getDay(),
													now.getHours(),
													0,
													"male",
												);
												setLinhUngDateInfo(info);
												setLinhUngShowMain(true);
												setLinhUngShowChanged(true);
												setLinhUngToggledLines(new Set());
											}}
											className="px-8 py-4 bg-gradient-to-r from-amber-500 to-amber-700 text-white font-black rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-transform text-sm sm:text-base mb-8 uppercase tracking-widest"
										>
											Thành Tâm Gieo Quẻ
										</button>
									) : (
										<button
											onClick={() => {
												setLinhUngLines([]);
												setLinhUngDateInfo(null);
												setLinhUngShowMain(false);
												setLinhUngShowChanged(false);
												setGieoQueAnalysis("");
												setGieoQueQuestion("");
												setLinhUngToggledLines(new Set());
											}}
											className="px-6 py-2.5 bg-slate-200 text-slate-700 font-bold text-sm md:text-base rounded-full hover:bg-slate-300 transition-all mb-8 shadow-sm"
										>
											Xin Quẻ Mới
										</button>
									)}

									<div className="w-full max-w-2xl mx-auto flex flex-col items-center">
										{linhUngLines.length === 6 &&
											(() => {
												const mainBinary = linhUngLines.map((v) =>
													v === 9 || v === 7 ? 1 : 0,
												);
												const movingSet = new Set<number>();
												linhUngLines.forEach((v, idx) => {
													if (v === 6 || v === 9) movingSet.add(idx + 1);
												});

												const currentMoving = movingSet;

												const changedBinary = mainBinary.map((v, idx) => {
													const isMoving = currentMoving.has(idx + 1);
													if (isMoving) return v ? 0 : 1;
													return v;
												});

												const qMainLower = getTrigramFromBinary(
													mainBinary.slice(0, 3),
												);
												const qMainUpper = getTrigramFromBinary(
													mainBinary.slice(3, 6),
												);
												const qChangedLower = getTrigramFromBinary(
													changedBinary.slice(0, 3),
												);
												const qChangedUpper = getTrigramFromBinary(
													changedBinary.slice(3, 6),
												);

												const mainPalaceInfo = getPalaceInfo(
													qMainUpper,
													qMainLower,
												);

												return (
													<div className="flex flex-col items-center w-full max-w-4xl content-start">
														{/* Date Info Block - ReadOnly */}
														{linhUngDateInfo && (
															<div className="w-full bg-white border border-slate-200 rounded-2xl shadow-sm mb-8 overflow-hidden">
																<div className="bg-slate-50 border-b border-slate-100 px-4 py-3 flex items-center justify-center gap-2">
																	<div className="w-2 h-2 rounded-full bg-amber-500"></div>
																	<h3 className="text-xs font-bold uppercase tracking-widest text-slate-700">
																		Thời Điểm Linh Ứng
																	</h3>
																	<div className="w-2 h-2 rounded-full bg-amber-500"></div>
																</div>
																<div className="p-4 sm:p-5">
																	<div className="grid grid-cols-4 gap-2 sm:gap-4 w-full">
																		<div className="flex flex-col gap-2">
																			<span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																				Giờ
																			</span>
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 sm:py-3 px-1 rounded-xl border border-amber-200/50 flex flex-col items-center justify-center shadow-inner">
																				{linhUngDateInfo.lunarHourName}
																			</div>
																		</div>
																		<div className="flex flex-col gap-2">
																			<span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																				Ngày
																			</span>
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 sm:py-3 px-1 rounded-xl border border-amber-200/50 flex flex-col items-center justify-center shadow-inner">
																				{linhUngDateInfo.lunarDayName}
																			</div>
																		</div>
																		<div className="flex flex-col gap-2">
																			<span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																				Tháng
																			</span>
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 sm:py-3 px-1 rounded-xl border border-amber-200/50 flex flex-col items-center justify-center shadow-inner">
																				{linhUngDateInfo.lunarMonthName}
																			</div>
																		</div>
																		<div className="flex flex-col gap-2">
																			<span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase text-center w-full tracking-widest">
																				Năm
																			</span>
																			<div className="bg-amber-50/80 text-amber-800 text-[10px] sm:text-xs font-bold text-center py-2 sm:py-3 px-1 rounded-xl border border-amber-200/50 flex flex-col items-center justify-center shadow-inner">
																				{linhUngDateInfo.lunarYearName}
																			</div>
																		</div>
																	</div>
																</div>
															</div>
														)}

														<div className="flex flex-row justify-center items-stretch gap-1.5 sm:gap-4 w-full mb-6 overflow-x-auto pb-2">
															{linhUngShowMain ? (
																<HexagramDisplay
																	upper={qMainUpper}
																	lower={qMainLower}
																	title="Quẻ Chính"
																	interactive={true}
																	onLineClick={(lineNum) => {
																		setLinhUngLines((prev) => {
																			const next = [...prev];
																			const current = next[lineNum - 1];
																			if (current === 6) next[lineNum - 1] = 8;
																			else if (current === 8) next[lineNum - 1] = 6;
																			else if (current === 9) next[lineNum - 1] = 7;
																			else if (current === 7) next[lineNum - 1] = 9;
																			return next;
																		});
																	}}
																	movingLines={currentMoving}
																	dayChi={
																		linhUngDateInfo?.lunarDayName?.split(" ")[1]
																	}
																	showStems={true}
																	narrowWidth={false}
																/>
															) : (
																<div
																	onClick={() => setLinhUngShowMain(true)}
																	className="flex flex-col mt-1 min-h-[150px] sm:min-h-[200px] flex-grow flex-shrink basis-0 min-w-[155px] sm:max-w-[200px] md:max-w-[240px] lg:max-w-[280px] rounded-xl bg-gradient-to-br from-amber-50 to-amber-100 border-2 border-dashed border-amber-300 flex items-center justify-center cursor-pointer hover:border-amber-500 hover:shadow-lg transition-all h-full"
																>
																	<span className="text-amber-700 font-bold uppercase tracking-widest text-xs sm:text-sm text-center px-2">
																		Lật Quẻ
																		<br />
																		Chính
																	</span>
																</div>
															)}

															{currentMoving.size > 0 &&
																(linhUngShowChanged ? (
																	<HexagramDisplay
																		upper={qChangedUpper}
																		lower={qChangedLower}
																		title="Quẻ Biến/Hỗ"
																		movingLines={currentMoving}
																		forcedPalaceElement={
																			mainPalaceInfo.palaceElement
																		}
																		withLucThuSpace={!!linhUngDateInfo}
																		showStems={true}
																		narrowWidth={false}
																		isChangedView={true}
																	/>
																) : (
																	<div
																		onClick={() => setLinhUngShowChanged(true)}
																		className="flex flex-col mt-1 min-h-[150px] sm:min-h-[200px] flex-grow flex-shrink basis-0 min-w-[155px] sm:max-w-[200px] md:max-w-[240px] lg:max-w-[280px] rounded-xl bg-gradient-to-br from-slate-50 to-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center cursor-pointer hover:border-slate-500 hover:shadow-lg transition-all h-full"
																	>
																		<span className="text-slate-600 font-bold uppercase tracking-widest text-xs sm:text-sm text-center px-2">
																			Lật Quẻ
																			<br />
																			Biến
																		</span>
																	</div>
																))}
														</div>
													</div>
												);
											})()}
									</div>
								</div>
							)}

							{gieoQueMode === "yNghia" && (
								<div className="flex flex-col items-center w-full">
									{!selectedLookupHex ? (
										<>
											<h2 className="text-lg md:text-xl font-black text-slate-800 uppercase tracking-widest mb-2 text-center">
												Từ Điển 64 Quẻ Dịch
											</h2>
											<p className="text-xs md:text-sm text-slate-500 mb-6 text-center max-w-lg">
												Tra cứu tóm tắt ý nghĩa và nguyên lý của 64 quẻ dịch.
												Bấm vào mỗi quẻ để yêu cầu AI phân tích chi tiết các
												khía cạnh.
											</p>
											<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 w-full max-w-4xl max-h-[600px] overflow-y-auto px-1 pb-4 custom-scrollbar">
												{Object.entries(HEXAGRAM_NAMES).map(([key, name]) => {
													const [upStr, lowStr] = key.split(",");
													const up = parseInt(upStr);
													const low = parseInt(lowStr);
													const trigramsNames = [
														"Càn (Thiên)",
														"Đoài (Trạch)",
														"Ly (Hỏa)",
														"Chấn (Lôi)",
														"Tốn (Phong)",
														"Khảm (Thủy)",
														"Cấn (Sơn)",
														"Khôn (Địa)",
													];
													return (
														<button
															key={key}
															onClick={() => {
																setSelectedLookupHex({ upper: up, lower: low });
																setGieoQueAnalysis("");
																setGieoQueQuestion(
																	"Phân tích tổng quan và ý nghĩa của quẻ này.",
																);
															}}
															className="p-3 border border-slate-200 rounded-xl bg-slate-50/50 hover:bg-amber-50 hover:border-amber-200 transition-all text-center flex flex-col items-center group cursor-pointer shadow-sm"
														>
															<div className="text-[10px] text-slate-400 mb-1 group-hover:text-amber-600 transition-colors uppercase tracking-widest">
																{trigramsNames[up].split(" ")[0]} +{" "}
																{trigramsNames[low].split(" ")[0]}
															</div>
															<div className="font-black text-slate-700 text-sm xl:text-[15px] group-hover:text-amber-700 transition-colors">
																{name}
															</div>
														</button>
													);
												})}
											</div>
										</>
									) : (
										<div className="flex flex-col items-center w-full max-w-xl">
											<button
												onClick={() => setSelectedLookupHex(null)}
												className="mb-6 px-4 py-2 bg-slate-100 text-slate-600 font-bold text-xs rounded-full hover:bg-slate-200 transition-all self-start flex items-center gap-2"
											>
												← Quay lại danh sách
											</button>

											<div className="flex justify-center w-full mb-6">
												<HexagramDisplay
													upper={selectedLookupHex.upper}
													lower={selectedLookupHex.lower}
													title={
														HEXAGRAM_NAMES[
															`${selectedLookupHex.upper},${selectedLookupHex.lower}`
														]
													}
													showStems={true}
													narrowWidth={true}
												/>
											</div>

											<div className="w-full bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 mb-6 shadow-sm">
												<div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
													<Book className="w-5 h-5 text-amber-600" />
													<h3 className="font-bold text-slate-800 uppercase tracking-widest text-sm">
														Từ Điển Luận Giải Dịch Lý
													</h3>
												</div>

												<div className="mb-6">
													<h4 className="text-xs font-bold text-amber-700 uppercase tracking-widest mb-2 flex items-center gap-2">
														<div className="w-1.5 h-1.5 bg-amber-500 rounded-full"></div>
														Ý nghĩa cốt lõi
													</h4>
													<p className="text-slate-700 text-sm leading-relaxed p-3 bg-slate-50 rounded-xl border border-slate-100">
														{
															HEXAGRAM_MEANINGS[
																`${selectedLookupHex.upper},${selectedLookupHex.lower}`
															]
														}
													</p>
												</div>

												<div className="mb-6">
													<h4 className="text-xs font-bold text-amber-700 uppercase tracking-widest mb-2 flex items-center gap-2">
														<div className="w-1.5 h-1.5 bg-amber-500 rounded-full"></div>
														Cấu trúc Ngự Quái
													</h4>
													<div className="flex flex-col md:flex-row gap-3">
														<div className="flex-1 p-3 bg-slate-50 rounded-xl border border-slate-100">
															<div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
																Ngoại Quái (Quẻ Thượng)
															</div>
															<div className="font-bold text-slate-800 text-sm mb-1">
																{TRIGRAM_NATURES[selectedLookupHex.upper].name}{" "}
																- Tượng:{" "}
																{
																	TRIGRAM_NATURES[selectedLookupHex.upper]
																		.nature
																}
															</div>
															<div className="text-[13px] text-slate-600">
																{
																	TRIGRAM_NATURES[selectedLookupHex.upper]
																		.meaning
																}
															</div>
														</div>
														<div className="flex-1 p-3 bg-slate-50 rounded-xl border border-slate-100">
															<div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
																Nội Quái (Quẻ Hạ)
															</div>
															<div className="font-bold text-slate-800 text-sm mb-1">
																{TRIGRAM_NATURES[selectedLookupHex.lower].name}{" "}
																- Tượng:{" "}
																{
																	TRIGRAM_NATURES[selectedLookupHex.lower]
																		.nature
																}
															</div>
															<div className="text-[13px] text-slate-600">
																{
																	TRIGRAM_NATURES[selectedLookupHex.lower]
																		.meaning
																}
															</div>
														</div>
													</div>
												</div>

												<div>
													<h4 className="text-xs font-bold text-amber-700 uppercase tracking-widest mb-2 flex items-center gap-2">
														<div className="w-1.5 h-1.5 bg-amber-500 rounded-full"></div>
														Tượng Truyện & Hàm Ý Sâu Sắc
													</h4>
													<div className="p-3 bg-amber-50/50 rounded-xl border border-amber-100">
														<p className="text-[13px] text-amber-900 leading-relaxed font-medium italic border-l-2 border-amber-400 pl-3 mb-3">
															"
															{
																HEXAGRAM_RELATIONS[
																	`${selectedLookupHex.upper},${selectedLookupHex.lower}`
																].connection
															}
															"
														</p>
														<p className="text-sm text-slate-800 leading-relaxed">
															{
																HEXAGRAM_RELATIONS[
																	`${selectedLookupHex.upper},${selectedLookupHex.lower}`
																].deepMeaning
															}
														</p>
													</div>
												</div>
											</div>
										</div>
									)}
								</div>
							)}
						</div>
					</React.Fragment>
				)}
			</main>

			<main
				className={`${activeTab === "honNhan" ? "flex" : "hidden"} flex-1 p-2 md:p-4 flex-col items-start justify-start max-w-7xl mx-auto w-full gap-4 bg-[#FDFBF7] text-slate-900 overflow-auto`}
			>
				{activeTab === "honNhan" && (
					<React.Fragment>
						<div className="flex flex-col lg:flex-row gap-4 w-full">
							<MarriageDateTable
								title="Nam"
								date={maleDate}
								lunarInfo={maleLunarInfo}
								onChange={handleMaleInputChange}
							/>
							<MarriageDateTable
								title="Nữ"
								date={femaleDate}
								lunarInfo={femaleLunarInfo}
								onChange={handleFemaleInputChange}
							/>
						</div>

						{(() => {
							const comp = getCompatibilityScore(
								maleLunarInfo,
								femaleLunarInfo,
								maleDate,
								femaleDate
							);
							if (!comp) return null;

							return (
								<div className="w-full space-y-4">
									{/* Header Result Summary */}
									<div className="bg-[#F2F2EB] border border-slate-200/60 rounded-3xl p-6 shadow-sm overflow-hidden relative group transition-all hover:shadow-md">
										{/* Background Accent */}
										<div className="absolute top-0 right-0 w-64 h-64 bg-slate-50 rounded-full -mr-32 -mt-32 transition-transform group-hover:scale-110 duration-700"></div>

										<div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
											<div className="flex items-center gap-5">
												<div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-amber-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-amber-200/50">
													<Heart size={32} fill="currentColor" />
												</div>
												<div className="flex flex-col">
													<h2 className="text-2xl font-serif font-black text-slate-800 uppercase tracking-tight leading-none mb-2">
														Kết Quả Hòa Hợp
													</h2>
													<div className="flex items-center gap-2">
														<div className="h-0.5 w-8 bg-amber-500 rounded-full"></div>
														<p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.3em]">
															Compatibility Result
														</p>
													</div>
												</div>
											</div>

											<div className="flex flex-wrap items-center justify-center gap-8 lg:gap-12">
												<div className="flex gap-8">
													<div className="flex flex-col items-center group/item text-center">
														<span className="text-[9px] text-slate-400 font-black uppercase tracking-[0.2em] mb-1 group-hover/item:text-blue-500 transition-colors">
															Nam tốt
														</span>
														<span className="text-3xl font-black text-blue-600 tracking-tighter tabular-nums drop-shadow-sm">
															{comp.maleGoodPercent}%
														</span>
														<div className="w-8 h-1 bg-blue-100 rounded-full mt-1.5 overflow-hidden">
															<div
																className="h-full bg-blue-500 rounded-full"
																style={{ width: `${comp.maleGoodPercent}%` }}
															></div>
														</div>
													</div>
													<div className="flex flex-col items-center group/item text-center">
														<span className="text-[9px] text-slate-400 font-black uppercase tracking-[0.2em] mb-1 group-hover/item:text-pink-500 transition-colors">
															Nữ tốt
														</span>
														<span className="text-3xl font-black text-pink-600 tracking-tighter tabular-nums drop-shadow-sm">
															{comp.femaleGoodPercent}%
														</span>
														<div className="w-8 h-1 bg-pink-100 rounded-full mt-1.5 overflow-hidden">
															<div
																className="h-full bg-pink-500 rounded-full"
																style={{ width: `${comp.femaleGoodPercent}%` }}
															></div>
														</div>
													</div>
												</div>

												<div className="relative w-24 h-24 flex items-center justify-center">
													<svg className="w-full h-full transform -rotate-90">
														<circle
															cx="48"
															cy="48"
															r="42"
															stroke="currentColor"
															strokeWidth="6"
															fill="transparent"
															className="text-slate-100"
														/>
														<circle
															cx="48"
															cy="48"
															r="42"
															stroke="currentColor"
															strokeWidth="6"
															fill="transparent"
															strokeDasharray={263.8}
															strokeDashoffset={
																263.8 - (263.8 * comp.totalScore) / 100
															}
															strokeLinecap="round"
															className="text-amber-500 transition-all duration-1000 ease-out shadow-sm"
														/>
													</svg>
													<div className="absolute flex flex-col items-center">
														<span className="text-2xl font-black text-slate-800 tracking-tighter">
															{comp.totalScore}%
														</span>
														<span className="text-[7px] text-slate-400 font-bold uppercase tracking-widest whitespace-nowrap">
															Hòa Hợp
														</span>
													</div>
												</div>
											</div>
										</div>
									</div>

									{/* Detailed Analysis Section - Compact Version */}
									<div className="w-full space-y-4">
										<div className="flex items-center justify-between px-2">
											<div className="flex flex-col gap-0.5">
												<h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
													<span className="w-6 h-[1.5px] bg-amber-500 rounded-full"></span>
													Luận Giải Chi Tiết
												</h3>
												<p className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.2em] ml-9">
													Scientific Correlation
												</p>
											</div>
										</div>

										<div className="grid grid-cols-2 gap-2 sm:gap-4">
											{comp.results.map((res: any, idx: number) => (
												<div
													key={idx}
													className="bg-[#F2F2EB] border border-slate-200/50 rounded-xl sm:rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300"
												>
													{/* Feature removed */}
												</div>
											))}
										</div>
									</div>
								</div>
							);
						})()}
					</React.Fragment>
				)}
			</main>

			{showJieQiModal && typeof date.year === "number" && (
				<JieQiModal year={date.year} onClose={() => setShowJieQiModal(false)} />
			)}
		</div>
	);
}
