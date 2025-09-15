import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { fetchAddableLessons, fetchOpenTurns, fetchTurnIdAndBizInfo, Lesson, OpenTurns, trySelectLesson } from "../api";

const parseTime = (timeStr: string) => {
    const [start, end] = timeStr.split('~');
    return {
        start: new Date(start),
        end: new Date(end)
    };
}

const Icon = ({ path, className }: { path: string, className?: string }) => (
    <svg class={`icon ${className || ''}`} viewBox="0 0 24 24">
        <path d={path} />
    </svg>
);

const ICONS = {
    teacher: "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
    type: "M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z",
    credits: "M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z",
    exam: "M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z",
};

const CourseCard = ({ lesson, selected, onClick }: { lesson: Lesson, selected: boolean, onClick: () => void }) => (
    <div class={`course-card ${selected ? 'selected' : ''}`} onClick={onClick}>
        <div class="course-card-header">
            <h3>{lesson.remark || lesson.nameZh}</h3>
            <p>{lesson.code}</p>
        </div>
        <div class="course-card-body">
            <div class="info-grid">
                <span><Icon path={ICONS.teacher} /> {lesson.teachers.map(t => t.nameZh).join(', ')}</span>
                <span><Icon path={ICONS.type} /> {lesson.courseType.nameZh}</span>
                <span><Icon path={ICONS.credits} /> {lesson.course.credits} 学分</span>
                <span><Icon path={ICONS.exam} /> {lesson.examMode.nameZh}</span>
            </div>
            <p class="time-place">{lesson.dateTimePlace.textZh}</p>
        </div>
    </div>
)

const WaitingScreen = ({ logs, startTime, onClose }: { logs: string[], startTime: Date, onClose: () => void }) => {
    const logAreaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (logAreaRef.current) {
            logAreaRef.current.scrollTop = logAreaRef.current.scrollHeight;
        }
    }, [logs]);

    return (
        <div class="waiting-overlay">
            <div class="waiting-container">
                <div class="waiting-header">
                    <h2>正在抢课...</h2>
                    <button class="close-btn" onClick={onClose}>✕</button>
                </div>
                <p>抢课开始于: {startTime.toLocaleString()}</p>
                <textarea ref={logAreaRef} class="log-area" readOnly value={logs.join('\n')} />
            </div>
        </div>
    )
};

const useSelectionProcess = (turn: OpenTurns, studentId: string, getLessons: () => Promise<Lesson[]>) => {
    const [isWaiting, setIsWaiting] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const intervalRef = useRef<number | null>(null);
    const timeoutRef = useRef<number | null>(null);

    const addLog = (message: string) => {
        const time = new Date().toLocaleTimeString();
        setLogs(prev => [...prev, `[${time}] ${message}`]);
    };

    const stopSelectionProcess = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
        setIsWaiting(false);
        addLog('抢课已停止');
    };

    const startSelectionProcess = async () => {
        setIsWaiting(true);
        addLog('开始抢课流程...');

        const lessonsToTry = await getLessons();
        if (lessonsToTry.length === 0) {
            addLog('错误: 未找到或未选择任何课程。');
            setIsWaiting(false);
            return;
        }
        addLog(`目标课程: ${lessonsToTry.map(l => l.remark || l.nameZh).join(', ')}`);

        const { start } = parseTime(turn.selectDateTimeText);
        const startTime = start.getTime();
        const endTime = Math.max(Date.now() + 60 * 1000, startTime + 60 * 1000);
        addLog(`抢课结束时间: ${new Date(endTime).toLocaleString()}`);

        const trySelect = async () => {
            for (const lesson of lessonsToTry) {
                addLog(`尝试选择: ${lesson.remark || lesson.nameZh}`);
                const result = await trySelectLesson({ studentId, lessonId: lesson.id.toString(), turnId: turn.id.toString() });
                if (result.success) {
                    addLog(`✅ 成功: ${lesson.remark || lesson.nameZh} 选择成功!`);
                    return true;
                } else {
                    addLog(`❌ 失败: ${lesson.remark || lesson.nameZh} - ${result.errorMessage.textZh}`);
                }
            }
            return false;
        }

        trySelect()
        intervalRef.current = setInterval(async () => {
            if (Date.now() > endTime) {
                clearInterval(intervalRef.current!);
                intervalRef.current = null;
                addLog('抢课时间已过，但仍未成功。停止抢课。');
                setIsWaiting(false);
                return;
            }
            if (await trySelect()) {
                clearInterval(intervalRef.current!);
                intervalRef.current = null;
                setIsWaiting(false);
            }
        }, 1000);
    }

    const handleStart = () => {
        const { start } = parseTime(turn.selectDateTimeText);
        const preStartTime = start.getTime() - 10 * 1000;
        addLog('已点击开始按钮。');
        if (Date.now() > preStartTime) {
            startSelectionProcess();
        } else {
            setIsWaiting(true);
            addLog(`等待至 ${new Date(preStartTime).toLocaleString()} 开始抢课...`);
            timeoutRef.current = setTimeout(startSelectionProcess, preStartTime - Date.now());
        }
    }

    return { isWaiting, logs, handleStart, startTime: parseTime(turn.selectDateTimeText).start, stopSelectionProcess };
}

const FilterMode = ({ turn, studentId, onBack }: { turn: OpenTurns, studentId: string, onBack: () => void }) => {
    const [filter, setFilter] = useState('');

    const getLessons = async () => {
        // This now fetches inside the process
        const allLessons = await fetchAddableLessons(turn.id.toString());
        return allLessons.filter(l => (l.remark || l.nameZh).includes(filter) || l.code.includes(filter));
    };

    const { isWaiting, logs, handleStart, startTime, stopSelectionProcess } = useSelectionProcess(turn, studentId, getLessons);

    if (isWaiting) return <WaitingScreen logs={logs} startTime={startTime} onClose={stopSelectionProcess} />;

    return (
        <div>
            <div class="screen-header">
                <button class="back-btn" onClick={onBack}>{'<'}</button>
                <h2>筛选模式</h2>
            </div>
            <input type="text" value={filter} onInput={e => setFilter(e.currentTarget.value)} placeholder="输入课程代码或名称" />
            <button onClick={handleStart} disabled={!filter}>开始等待抢课</button>
        </div>
    )
}

const ListMode = ({ turn, studentId, onBack }: { turn: OpenTurns, studentId: string, onBack: () => void }) => {
    const [lessons, setLessons] = useState<Lesson[]>([]);
    const [selectedLessons, setSelectedLessons] = useState<Set<number>>(new Set());
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState('');

    useEffect(() => {
        setLoading(true);
        fetchAddableLessons(turn.id.toString()).then(l => {
            setLessons(l);
            setLoading(false);
        });
    }, [turn]);

    const toggleLesson = (id: number) => {
        const newSet = new Set(selectedLessons);
        newSet.has(id) ? newSet.delete(id) : newSet.add(id);
        setSelectedLessons(newSet);
    }

    const filteredLessons = useMemo(() => {
        if (!filter) return lessons;
        return lessons.filter(l => (l.remark || l.nameZh).includes(filter) || l.code.includes(filter) || l.teachers.some(t => t.nameZh.includes(filter)));
    }, [lessons, filter]);

    const getLessons = async () => {
        return lessons.filter(l => selectedLessons.has(l.id));
    };

    const { isWaiting, logs, handleStart, startTime, stopSelectionProcess } = useSelectionProcess(turn, studentId, getLessons);

    if (isWaiting) return <WaitingScreen logs={logs} startTime={startTime} onClose={stopSelectionProcess} />;

    return (
        <div>
            <div class="screen-header">
                <button class="back-btn" onClick={onBack}>{'<'}</button>
                <h2>列表选择模式</h2>
            </div>
            <input type="text" value={filter} onInput={e => setFilter(e.currentTarget.value)} placeholder="筛选课程..." />
            {loading && <p>课程列表中...</p>}
            <div class="course-list">
                {filteredLessons.map(l => (
                    <CourseCard lesson={l} key={l.id} selected={selectedLessons.has(l.id)} onClick={() => toggleLesson(l.id)} />
                ))}
            </div>
            <button onClick={handleStart} disabled={selectedLessons.size === 0}>开始等待抢课</button>
        </div>
    )
}

export const App = () => {
    const [info, setInfo] = useState<{ studentId: string; bizTypeId: string; } | null>(null);
    const [openTurns, setOpenTurns] = useState<OpenTurns[]>([]);
    const [selectedTurn, setSelectedTurn] = useState<OpenTurns | null>(null);
    const [mode, setMode] = useState<'filter' | 'list' | null>(null);

    useEffect(() => {
        fetchTurnIdAndBizInfo().then(setInfo).catch(e => {
            console.error(e);
            alert('无法获取用户信息, 请确认您在教务系统页面。')
        });
    }, []);

    useEffect(() => {
        if (info) fetchOpenTurns(info).then(setOpenTurns);
    }, [info]);

    const renderContent = () => {
        if (!info) return <p>加载中...</p>;
        if (!selectedTurn) return (
            <div>
                <h2>选择轮次</h2>
                <ul>{openTurns.map(turn => <li key={turn.id}><button className="btn-select-turn" onClick={() => setSelectedTurn(turn)}>
                    <span className="name">
                        {turn.name}
                    </span>
                    <span className="time">
                        {turn.selectDateTimeText}
                    </span>
                </button></li>)}</ul>
            </div>
        );
        if (!mode) return (
            <div>
                <div class="screen-header">
                    <button class="back-btn" onClick={() => setSelectedTurn(null)}>{'<'}</button>
                    <h2>选择模式</h2>
                </div>
                <button onClick={() => setMode('filter')}>使用课程代码/名称筛选</button>
                <button onClick={() => setMode('list')} disabled={!selectedTurn.turnMode.enablePreSelect}>从列表选择</button>
            </div>
        );
        if (mode === 'filter') return <FilterMode turn={selectedTurn} studentId={info.studentId} onBack={() => setMode(null)} />
        if (mode === 'list') return <ListMode turn={selectedTurn} studentId={info.studentId} onBack={() => setMode(null)} />
    }

    return (
        <div class="course-select-helper">
            <h1>自动抢课</h1>
            {renderContent()}
        </div>
    );
}