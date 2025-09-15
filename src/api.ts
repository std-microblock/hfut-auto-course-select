
export interface OpenTurns {
    id: number;
    name: string;
    bulletin: string;
    openDateTimeText: string;
    // datetime like: 2025-09-15 11:00:00~2025-09-17 17:00:00
    selectDateTimeText: string;
    dropDateTimeText: string;
    addRulesText: string[];
    dropRulesText: any[];
    turnMode: TurnMode;
    allowEnter: boolean;
    disallowReasons: any[];
}

export interface TurnMode {
    enablePreSelect: boolean;
    enableDelayRelease: boolean;
    enableVirtualWallet: boolean;
    showCount: boolean;
}

const BASE_URL = 'https://jxglstu.hfut.edu.cn/eams5-student/ws/for-std/course-select';

export interface Lesson {
    id: number;
    nameZh: string;
    nameEn: null;
    code: string;
    teachers: Course[];
    course: Course;
    courseType: Course;
    examMode: Course;
    limitCount: number;
    dateTimePlace: DateTimePlace;
    scheduleGroups: ScheduleGroup[];
    remark: string;
}

export interface Course {
    id: number;
    nameZh: string;
    nameEn: null | string;
    code?: string;
    credits?: number;
}

export interface DateTimePlace {
    textZh: string;
    textEn: string;
    text: string;
}

export interface ScheduleGroup {
    id: number;
    no: number;
    limitCount: number;
    dateTimePlace: DateTimePlace;
    default: boolean;
}


export async function fetchAddableLessons(turnId: string): Promise<Lesson[]> {
    const response = await fetch(`${BASE_URL}/addable-lessons`, {
        method: 'POST',
        body: new URLSearchParams({ turnId }),
    });
    return response.json();
}

export async function fetchStdCount(lessonIds: string[]): Promise<{
    [lessonId: string]: number;
}> {
    const params = new URLSearchParams();
    lessonIds.forEach(id => params.append('lessonIds[]', id));
    const response = await fetch(`${BASE_URL}/std-count`, {
        method: 'POST',
        body: params,
    });
    return response.json();
}

export interface SelectResult {
    id: string;
    requestId: string;
    exception: null;
    errorMessage: {
        textZh: string;
        textEn: string;
        text: string;
    };
    success: boolean;
}

export const trySelectLesson = async ({
    studentId, lessonId, turnId
}: {
    studentId: string;
    lessonId: string;
    turnId: string;
}) => {
    const response = await fetch(`${BASE_URL}/add-request`, {
        method: 'POST',
        body: new URLSearchParams({
            studentAssoc: studentId,
            lessonAssoc: lessonId,
            courseSelectTurnAssoc: turnId,
            scheduleGroupAssoc: '',
            virtualCost: '0'
        })
    });
    const id = await response.text();
    const response2 = await fetch(`${BASE_URL}/add-drop-response`, {
        method: "POST",
        body: new URLSearchParams({
            studentId, requestId: id
        })
    })

    return (await response2.json()) as SelectResult;
}

export const fetchTurnIdAndBizInfo = async () => {
    const res = await fetch('https://jxglstu.hfut.edu.cn/eams5-student/for-std/course-select')
    const num = res.url.split('/').pop();
    if (parseInt(num).toString() === num) {
        const resp = await res.text();
        const bizTypeIdMatch = resp.match(/bizTypeId:\s*(\d+)/);
        const studentIdMatch = resp.match(/studentId:\s*(\d+)/);
        if (bizTypeIdMatch && studentIdMatch) {
            const bizTypeId = bizTypeIdMatch[1];
            const studentId = studentIdMatch[1];
            return {
                bizTypeId,
                studentId
            }
        } else {
            throw new Error('Failed to parse bizTypeId or studentId');
        }
    } else {
        throw new Error('Failed to fetch turnId');
    }
}


export const fetchOpenTurns = async ({
    bizTypeId, studentId
}: {
    bizTypeId: string;
    studentId: string;
}) => {
    const response = await fetch(`${BASE_URL}/open-turns`, {
        method: 'POST',
        body: new URLSearchParams({
            bizTypeId,
            studentId
        })
    });
    return response.json() as Promise<OpenTurns[]>;
}