import { useState, useMemo, useEffect } from "react";
import {
  GraduationCap,
  BarChart3,
  Brain,
  TrendingUp,
  Sparkles,
  Target,
  Globe,
  Award,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";
import type { DataRecord, ModelName, PredictionInput, TrainedModel } from "./lib/types";
import { ALL_DATA, UNIQUE_COLLEGES, UNIQUE_DEGREES, UNIQUE_SPECIALTIES, UNIQUE_COUNTRIES, getLabelCounts, getCountsByField, getCrossTab } from "./lib/data";
import { trainModel, predictInput, trainTestValSplit } from "./lib/models";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  StackedBarChart, ComposedChart, Line,
} from "recharts";

const FEATURES: (keyof DataRecord)[] = ["college", "degree", "specialty", "country"];

const COLORS = {
  primary: "#1a6b3c",
  secondary: "#2e9e5b",
  accent: "#f59e0b",
  success: "#22c55e",
  warning: "#f59e0b",
  error: "#ef4444",
  neutral: "#64748b",
};

const LABEL_COLORS: Record<string, string> = {
  "إنهاء": "#ef4444",
  "تخرج": "#22c55e",
  "تمديد": "#f59e0b",
};

type TabId = "predict" | "eda";

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("predict");
  const [models, setModels] = useState<Record<string, TrainedModel>>({});
  const [isTraining, setIsTraining] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState("");
  const [bestModel, setBestModel] = useState<string>("");

  const { train, test, val } = useMemo(() => trainTestValSplit(ALL_DATA, 0.7, 0.15, 0.15, 42), []);

  useEffect(() => {
    let cancelled = false;
    async function trainAll() {
      setIsTraining(true);
      const modelNames: ModelName[] = ["RandomForest", "GradientBoosting", "DecisionTree", "LogisticRegression"];
      const results: Record<string, TrainedModel> = {};

      for (const name of modelNames) {
        if (cancelled) return;
        setTrainingProgress(`جاري تدريب نموذج ${name}...`);
        await new Promise((r) => setTimeout(r, 100));
        const model = trainModel(name, train, test, val, FEATURES as any);
        results[name] = model;
        setModels({ ...results });
        await new Promise((r) => setTimeout(r, 50));
      }

      // Find best model by test accuracy
      let best = "";
      let bestAcc = -1;
      for (const [name, m] of Object.entries(results)) {
        if (m.metrics.testAccuracy > bestAcc) {
          bestAcc = m.metrics.testAccuracy;
          best = name;
        }
      }
      if (!cancelled) {
        setBestModel(best);
        setTrainingProgress("");
        setIsTraining(false);
      }
    }
    trainAll();
    return () => { cancelled = true; };
  }, []);

  const tabs = [
    { id: "predict" as TabId, label: "التنبؤ", icon: Target },
    { id: "eda" as TabId, label: "تحليل البيانات", icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-[#f0f7f2]" dir="rtl">
      {/* Header */}
      <header className="bg-gradient-to-l from-[#0d3d22] via-[#1a6b3c] to-[#2e9e5b] text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center gap-4">
              <div className="bg-white rounded-xl p-1.5 shadow-md">
                <img src="/logo.jpeg" alt="شعار جامعة الملك عبدالعزيز" className="w-12 h-12 object-contain" />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight">نظام التنبؤ بمسار المبتعث</h1>

              </div>
            </div>
            {bestModel && !isTraining && (
              <div className="hidden md:flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg backdrop-blur-sm">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span className="text-sm">أفضل نموذج: {bestModel}</span>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white border-b border-green-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? "border-[#1a6b3c] text-[#1a6b3c]"
                      : "border-transparent text-slate-500 hover:text-[#1a6b3c] hover:bg-green-50"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isTraining && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-[#1a6b3c] animate-spin" />
            <div>
              <p className="text-sm font-medium text-green-900">{trainingProgress || "جاري تدريب النماذج..."}</p>
              <p className="text-xs text-green-700">يتم تدريب 4 نماذج ذكاء اصطناعي ومقارنتها لاختيار الأفضل</p>
            </div>
          </div>
        )}

        {activeTab === "predict" && <PredictTab models={models} bestModel={bestModel} />}
        {activeTab === "eda" && <EdaTab />}
      </main>

      {/* Footer */}
      <footer className="bg-gradient-to-l from-[#0d3d22] via-[#1a6b3c] to-[#2e9e5b] text-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <img src="/logo.jpeg" alt="شعار" className="w-8 h-8 object-contain bg-white rounded-lg p-0.5" />
            <p className="text-sm text-center text-green-100">
              جامعة الملك عبدالعزيز — نظام التنبؤ بمسار المبتعث
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ===== Predict Tab =====
function PredictTab({ models, bestModel }: { models: Record<string, TrainedModel>; bestModel: string }) {
  const [input, setInput] = useState<PredictionInput>({
    college: "",
    degree: "",
    specialty: "",
    country: "",
  });
  const [result, setResult] = useState<ReturnType<typeof predictInput> | null>(null);

  const model = models[bestModel];

  const specialtyOptions = UNIQUE_SPECIALTIES;

  const handlePredict = () => {
    if (!model || !input.college || !input.degree || !input.specialty || !input.country) return;
    setResult(predictInput(model, input, FEATURES as any));
  };

  const canPredict = model && input.college && input.degree && input.specialty && input.country;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Input Form */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center gap-2 mb-5">
          <Target className="w-5 h-5 text-[#1a6b3c]" />
          <h2 className="text-lg font-bold text-slate-800">إدخال بيانات المبتعث</h2>
        </div>

        <div className="space-y-4">
          <FormField label="الكلية" icon={Award}>
            <select
              value={input.college}
              onChange={(e) => setInput({ ...input, college: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-slate-700"
            >
              <option value="">اختر الكلية</option>
              {UNIQUE_COLLEGES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </FormField>

          <FormField label="التخصص" icon={Brain}>
            <select
              value={input.specialty}
              onChange={(e) => setInput({ ...input, specialty: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-slate-700"
            >
              <option value="">اختر التخصص</option>
              {specialtyOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </FormField>

          <FormField label="الدرجة العلمية" icon={GraduationCap}>
            <select
              value={input.degree}
              onChange={(e) => setInput({ ...input, degree: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-slate-700"
            >
              <option value="">اختر الدرجة العلمية</option>
              {UNIQUE_DEGREES.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </FormField>

          <FormField label="الدولة" icon={Globe}>
            <select
              value={input.country}
              onChange={(e) => setInput({ ...input, country: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-slate-700"
            >
              <option value="">اختر الدولة</option>
              {UNIQUE_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </FormField>

          <button
            onClick={handlePredict}
            disabled={!canPredict}
            className="w-full py-3 rounded-lg bg-[#1a6b3c] text-white font-semibold hover:bg-[#0d3d22] disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            <Sparkles className="w-5 h-5" />
            تنبؤ بمسار المبتعث
          </button>
        </div>
      </div>

      {/* Result */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center gap-2 mb-5">
          <TrendingUp className="w-5 h-5 text-[#1a6b3c]" />
          <h2 className="text-lg font-bold text-slate-800">نتيجة التنبؤ</h2>
        </div>

        {!result && (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400">
            <Target className="w-12 h-12 mb-3 opacity-50" />
            <p className="text-sm">أدخل بيانات المبتعث ثم اضغط على زر التنبؤ</p>
          </div>
        )}

        {result && (
          <div className="space-y-5">
            {/* Main Prediction */}
            <div className={`p-5 rounded-xl border-2 ${result.prediction === "تخرج" ? "bg-green-50 border-green-300" : result.prediction === "تمديد" ? "bg-amber-50 border-amber-300" : "bg-red-50 border-red-300"}`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600 mb-1">المسار المتوقع</p>
                  <p className="text-2xl font-bold text-slate-800">{result.prediction}</p>
                </div>
                {result.prediction === "تخرج" ? (
                  <CheckCircle2 className="w-10 h-10 text-green-500" />
                ) : result.prediction === "تمديد" ? (
                  <Clock className="w-10 h-10 text-amber-500" />
                ) : (
                  <XCircle className="w-10 h-10 text-red-500" />
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-slate-200">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">نسبة الثقة</span>
                  <span className="font-bold text-slate-800">{(result.confidence * 100).toFixed(1)}%</span>
                </div>
                <div className="mt-1.5 w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${result.confidence * 100}%`, backgroundColor: LABEL_COLORS[result.prediction] }} />
                </div>
              </div>
            </div>

            {/* Probabilities */}
            <div>
              <p className="text-sm font-medium text-slate-700 mb-3">احتمالات كل مسار</p>
              <div className="space-y-2.5">
                {(Object.entries(result.probabilities) as [string, number][]).map(([label, prob]) => (
                  <div key={label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600">{label}</span>
                      <span className="font-medium text-slate-800">{(prob * 100).toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${prob * 100}%`, backgroundColor: LABEL_COLORS[label] }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Suggestions */}
            <div className="bg-green-50 rounded-xl p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-[#1a6b3c]" />
                <p className="text-sm font-medium text-green-900">اقتراحات الذكاء الاصطناعي</p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {result.prediction === "تخرج" && "المبتعث على مسار التخرج بنسبة عالية. يُنصح بالاستعداد للعودة والتقديم على الوظائف الأكاديمية المتاحة."}
                {result.prediction === "تمديد" && "المبتعث على مسار التمديد. يُنصح بمراجعة المدة المتبقية والتأكد من توافق التمديد مع قرار 6/12/1445 الذي يحدد تمديد واحد فقط."}
                {result.prediction === "إنهاء" && "المبتعث على مسار إنهاء البعثة دون الحصول على الدرجة. يُنصح بمراجعة خطة الدراسة وتقديم تمديد قبل انتهاء البعثة لتفادي الإنهاء."}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FormField({ label, icon: Icon, children }: { label: string; icon: any; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
        <Icon className="w-4 h-4 text-slate-400" />
        {label}
      </label>
      {children}
    </div>
  );
}

// ===== EDA Tab =====
function EdaTab() {
  const labelCounts = getLabelCounts();
  const countryCounts = getCountsByField("country");
  const degreeCounts = getCountsByField("degree");
  const collegeCounts = getCountsByField("college");

  const topCountries = Object.entries(countryCounts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const topDegrees = Object.entries(degreeCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const topColleges = Object.entries(collegeCounts).sort((a, b) => b[1] - a[1]).slice(0, 12);

  const countryCrossTab = getCrossTab("country");
  const degreeCrossTab = getCrossTab("degree");

  const topCountryCross = Object.entries(countryCrossTab)
    .sort((a, b) => (b[1]["تمديد"] || 0) + (b[1]["تخرج"] || 0) + (b[1]["إنهاء"] || 0) - ((a[1]["تمديد"] || 0) + (a[1]["تخرج"] || 0) + (a[1]["إنهاء"] || 0)))
    .slice(0, 8)
    .map(([country, counts]) => ({
      country,
      "إنهاء": counts["إنهاء"] || 0,
      "تخرج": counts["تخرج"] || 0,
      "تمديد": counts["تمديد"] || 0,
    }));

  const topDegreeCross = Object.entries(degreeCrossTab)
    .sort((a, b) => (b[1]["تمديد"] || 0) + (b[1]["تخرج"] || 0) + (b[1]["إنهاء"] || 0) - ((a[1]["تمديد"] || 0) + (a[1]["تخرج"] || 0) + (a[1]["إنهاء"] || 0)))
    .slice(0, 8)
    .map(([degree, counts]) => ({
      degree,
      "إنهاء": counts["إنهاء"] || 0,
      "تخرج": counts["تخرج"] || 0,
      "تمديد": counts["تمديد"] || 0,
    }));

  const pieData = Object.entries(labelCounts).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="إجمالي السجلات" value={ALL_DATA.length.toLocaleString("ar")} icon={BarChart3} color="green" />
        <StatCard title="عدد الكليات" value={Object.keys(collegeCounts).length.toLocaleString("ar")} icon={Award} color="emerald" />
        <StatCard title="عدد الدول" value={Object.keys(countryCounts).length.toLocaleString("ar")} icon={Globe} color="amber" />
        <StatCard title="عدد التخصصات" value={Object.keys(getCountsByField("specialty")).length.toLocaleString("ar")} icon={Brain} color="slate" />
      </div>

      {/* Label Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="توزيع المسارات (إنهاء / تخرج / تمديد)">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={(e: any) => `${e.name}: ${e.value}`}>
                {pieData.map((entry, i) => (
                  <Cell key={i} fill={LABEL_COLORS[entry.name]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="توزيع المسارات حسب الدولة">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topCountryCross} layout="vertical" margin={{ right: 20, left: 60 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="country" width={60} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="تخرج" stackId="a" fill={LABEL_COLORS["تخرج"]} />
              <Bar dataKey="تمديد" stackId="a" fill={LABEL_COLORS["تمديد"]} />
              <Bar dataKey="إنهاء" stackId="a" fill={LABEL_COLORS["إنهاء"]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Country and Degree Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="أكثر الدول ابتعاثاً">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topCountries.map(([c, v]) => ({ country: c, count: v }))} margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="country" angle={-35} textAnchor="end" height={70} tick={{ fontSize: 10 }} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#1a6b3c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="توزيع المسارات حسب الدرجة العلمية">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topDegreeCross} margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="degree" angle={-25} textAnchor="end" height={60} tick={{ fontSize: 10 }} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="تخرج" stackId="a" fill={LABEL_COLORS["تخرج"]} />
              <Bar dataKey="تمديد" stackId="a" fill={LABEL_COLORS["تمديد"]} />
              <Bar dataKey="إنهاء" stackId="a" fill={LABEL_COLORS["إنهاء"]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Top Colleges */}
      <ChartCard title="أكثر الكليات تمثيلاً">
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={topColleges.map(([c, v]) => ({ college: c.length > 25 ? c.slice(0, 25) + "..." : c, count: v }))} layout="vertical" margin={{ right: 20, left: 120 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" />
            <YAxis type="category" dataKey="college" width={120} tick={{ fontSize: 10 }} />
            <Tooltip />
            <Bar dataKey="count" fill="#2e9e5b" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Key Insights */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-[#1a6b3c]" />
          <h3 className="text-lg font-bold text-slate-800">رؤى تحليلية</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InsightCard
            title="أكثر دولة تمديداً"
            value={Object.entries(countryCrossTab).sort((a, b) => (b[1]["تمديد"] || 0) - (a[1]["تمديد"] || 0))[0]?.[0] || "-"}
            subtitle={`${Object.entries(countryCrossTab).sort((a, b) => (b[1]["تمديد"] || 0) - (a[1]["تمديد"] || 0))[0]?.[1]["تمديد"] || 0} حالة تمديد`}
          />
          <InsightCard
            title="أكثر دولة تخرجاً"
            value={Object.entries(countryCrossTab).sort((a, b) => (b[1]["تخرج"] || 0) - (a[1]["تخرج"] || 0))[0]?.[0] || "-"}
            subtitle={`${Object.entries(countryCrossTab).sort((a, b) => (b[1]["تخرج"] || 0) - (a[1]["تخرج"] || 0))[0]?.[1]["تخرج"] || 0} حالة تخرج`}
          />
          <InsightCard
            title="أكثر درجة تمديداً"
            value={Object.entries(degreeCrossTab).sort((a, b) => (b[1]["تمديد"] || 0) - (a[1]["تمديد"] || 0))[0]?.[0] || "-"}
            subtitle={`${Object.entries(degreeCrossTab).sort((a, b) => (b[1]["تمديد"] || 0) - (a[1]["تمديد"] || 0))[0]?.[1]["تمديد"] || 0} حالة تمديد`}
          />
          <InsightCard
            title="نسبة التخرج الإجمالية"
            value={`${((labelCounts["تخرج"] / ALL_DATA.length) * 100).toFixed(1)}%`}
            subtitle={`${labelCounts["تخرج"]} من ${ALL_DATA.length}`}
          />
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: string; icon: any; color: string }) {
  const colorMap: Record<string, string> = {
    sky: "bg-green-50 text-[#1a6b3c] border-green-200",
    teal: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-600 border-amber-200",
    slate: "bg-slate-50 text-slate-600 border-slate-200",
  };
  return (
    <div className={`rounded-xl border p-5 ${colorMap[color]}`}>
      <Icon className="w-6 h-6 mb-2" />
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-slate-600 mt-1">{title}</p>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
      <h3 className="text-base font-bold text-slate-800 mb-4">{title}</h3>
      {children}
    </div>
  );
}

function InsightCard({ title, value, subtitle }: { title: string; value: string; subtitle: string }) {
  return (
    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="text-lg font-bold text-slate-800 mt-1">{value}</p>
      <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
    </div>
  );
}
