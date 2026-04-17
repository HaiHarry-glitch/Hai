
import { SCRIPT_URL } from '../constants';
import type { StudentInfo, IeltsResult, ErrorAnalysisItem, TaskInfo } from '../types';

// Cờ để tránh gửi kết quả nhiều lần do re-render
let resultsSubmitted = false;

/**
 * Gửi dữ liệu chi tiết về bài làm thành công đến Google Sheets.
 * Cơ chế: fetch mode 'no-cors'.
 * Định dạng: JSON body với field 'data' chứa chuỗi nối bằng |||.
 */
export const submitResultsToSheet = async (
    studentInfo: StudentInfo,
    taskInfo: TaskInfo,
    essayText: string,
    fullResult: IeltsResult,
    allErrors: ErrorAnalysisItem[],
    duration: number
): Promise<boolean> => {
    if (resultsSubmitted) return Promise.resolve(true);

    const submissionId = `${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const timestamp = new Date().toISOString();

    const wordCount = essayText.trim().split(/\s+/).filter(Boolean).length;
    const grammarErrorsCount = allErrors.filter(e => e.error_type === 'Grammar').length;
    const vocabErrorsCount = allErrors.filter(e => e.error_type === 'Vocabulary').length;
    const otherErrorsCount = allErrors.length - grammarErrorsCount - vocabErrorsCount;
    
    // Tạo chuỗi chi tiết lỗi, nối bằng dấu ;;;
    const detailedErrorsString = allErrors
        .map(e => `[${e.error_type}|${e.sub_type || 'N/A'}] "${e.incorrect_phrase}" -> "${e.suggested_correction}"`)
        .join(';;;');
        
    // Chuẩn bị mảng dữ liệu theo đúng thứ tự cột trong Google Sheet (Code.gs: handleWritingTask2)
    const dataFields = [
        submissionId,
        timestamp,
        studentInfo.name,
        studentInfo.className,
        taskInfo.assignmentId || "N/A",
        taskInfo.question,
        duration,
        wordCount,
        fullResult.overallBand.toFixed(1),
        fullResult.scores.taskResponse.band.toFixed(1),
        fullResult.scores.coherenceAndCohesion.band.toFixed(1),
        fullResult.scores.lexicalResource.band.toFixed(1),
        fullResult.scores.grammaticalRangeAndAccuracy.band.toFixed(1),
        allErrors.length,
        grammarErrorsCount,
        vocabErrorsCount,
        otherErrorsCount,
        fullResult.scores.taskResponse.feedback.replace(/(\r\n|\n|\r)/gm, " "),
        fullResult.scores.coherenceAndCohesion.feedback.replace(/(\r\n|\n|\r)/gm, " "),
        fullResult.scores.lexicalResource.feedback.replace(/(\r\n|\n|\r)/gm, " "),
        fullResult.scores.grammaticalRangeAndAccuracy.feedback.replace(/(\r\n|\n|\r)/gm, " "),
        detailedErrorsString,
        essayText.replace(/(\r\n|\n|\r)/gm, " <br> ")
    ];

    // Nối các trường dữ liệu bằng dấu ||| để Apps Script split ra
    const dataString = dataFields.join('|||');
    
    // Payload theo định dạng Code.gs mong đợi: source='writing_task_2', data='...'
    const payloadObject = {
        source: 'writing_task_2',
        data: dataString
    };

    console.log("🚀 [SheetService] Sending WRITING TASK 2 payload:", payloadObject);

    try {
        await fetch(SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors', // QUAN TRỌNG: Cho phép gửi cross-origin
            headers: {
                'Content-Type': 'text/plain', // Sử dụng text/plain để tránh preflight check
            },
            body: JSON.stringify(payloadObject)
        });
        
        resultsSubmitted = true;
        console.log("✅ [SheetService] Request sent (no-cors).");
        return true;
    } catch (error) {
        console.error('❌ [SheetService] Fetch error:', error);
        return false;
    }
};

/**
 * Gửi thông tin về một lần chấm bài thất bại.
 */
export const submitFailureToSheet = (
    studentInfo: StudentInfo,
    taskInfo: TaskInfo,
    essayText: string,
    errorMessage: string,
    duration: number
) => {
    const submissionId = `${Date.now()}-FAIL-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const timestamp = new Date().toISOString();
    const wordCount = essayText.trim().split(/\s+/).filter(Boolean).length;

    const dataFields = [
        submissionId,
        timestamp,
        studentInfo.name,
        studentInfo.className,
        taskInfo.assignmentId || "N/A",
        taskInfo.question,
        duration,
        wordCount,
        'FAIL', 'FAIL', 'FAIL', 'FAIL', 'FAIL',
        -1, -1, -1, -1,
        `GRADING_FAILED: ${errorMessage.replace(/(\r\n|\n|\r)/gm, " ")}`,
        '', '', '',
        'CHẤM TAY',
        essayText.replace(/(\r\n|\n|\r)/gm, " <br> ")
    ];
    
    const dataString = dataFields.join('|||');

    const payloadObject = {
        source: 'writing_task_2',
        data: dataString
    };

    console.log("🚀 [SheetService] Sending FAILURE report:", payloadObject);

    fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(payloadObject)
    }).catch(console.error);
};

export const sendTestSubmission = async () => {
    // Không thay đổi logic test
    return Promise.resolve();
};
