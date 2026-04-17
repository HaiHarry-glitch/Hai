import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { StudentInfo, WritingConfig, TaskInfo, SessionState } from '../../../types';
import ConfirmationModal from '../../modals/ConfirmationModal';

interface WritingAreaProps {
    taskQuestion: string;
    onSubmit: (essayText: string) => void;
    startTimeRef: React.MutableRefObject<Date | null>;
    savedSessionState: SessionState | null;
    studentInfo: StudentInfo;
    writingConfig: WritingConfig;
    taskInfo: TaskInfo;
    isSubmitting: boolean;
}

const LOCAL_STORAGE_KEY = 'hin_writing_task2_progress';

const WritingArea: React.FC<WritingAreaProps> = ({ taskQuestion, onSubmit, startTimeRef, savedSessionState, studentInfo, writingConfig, taskInfo, isSubmitting }) => {
    const [essayText, setEssayText] = useState('');
    const [wordCount, setWordCount] = useState(0);
    const [timer, setTimer] = useState('40:00');
    const [timerColor, setTimerColor] = useState('var(--hin-blue)');
    const [isConfirmModalVisible, setIsConfirmModalVisible] = useState(false);
    
    const timerIntervalRef = useRef<number | null>(null);
    const cheatCountRef = useRef(0);
    const milestonesRef = useRef({ w100: false, w250: false, t20: false });
    const essayTextRef = useRef(essayText);
    
    useEffect(() => {
        essayTextRef.current = essayText;
    }, [essayText]);

    const dispatchToast = (message: string, type: 'success' | 'info' = 'info') => {
        window.dispatchEvent(new CustomEvent('show-toast', { detail: { message, type } }));
    };

    const startTimer = useCallback((durationInSeconds: number) => {
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

        let remaining = durationInSeconds;
        timerIntervalRef.current = window.setInterval(() => {
            const minutes = Math.floor(remaining / 60);
            const seconds = remaining % 60;
            
            setTimer(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);

            if (remaining < 300) setTimerColor('var(--danger-color)');
            else if (remaining < 600) setTimerColor('var(--warning-color)');
            else setTimerColor('var(--hin-blue)');

            if (remaining === 20 * 60 && !milestonesRef.current.t20) {
                dispatchToast("Bạn đã đi được nửa chặng đường! Tiếp tục tập trung nào.");
                milestonesRef.current.t20 = true;
            }

            if (--remaining < 0) {
                if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
                dispatchToast("Đã hết giờ! Bài làm của bạn sẽ được nộp tự động.", "info");
                if (!isSubmitting) onSubmit(essayTextRef.current);
            }
        }, 1000);
    }, [onSubmit, isSubmitting]);

    const saveProgress = useCallback(() => {
        if (!studentInfo || !startTimeRef.current || isSubmitting) return;
        const stateToSave: SessionState = {
            ...studentInfo,
            ...writingConfig,
            ...taskInfo,
            essayText: essayText,
            startTime: startTimeRef.current.toISOString(),
        };
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stateToSave));
    }, [essayText, studentInfo, writingConfig, taskInfo, startTimeRef, isSubmitting]);
    
    useEffect(() => {
        if (savedSessionState) {
            setEssayText(savedSessionState.essayText);
            startTimeRef.current = new Date(savedSessionState.startTime);
            const elapsedTime = Math.round((new Date().getTime() - startTimeRef.current.getTime()) / 1000);
            const remainingTime = 40 * 60 - elapsedTime;
            startTimer(remainingTime > 0 ? remainingTime : 0);
        } else {
            startTimeRef.current = new Date();
            startTimer(40 * 60);
        }

        return () => {
            if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        };
    }, [startTimer, savedSessionState, startTimeRef]);

    useEffect(() => {
        const words = essayText.trim() === '' ? 0 : essayText.trim().split(/\s+/).length;
        setWordCount(words);

        const saveTimeout = setTimeout(saveProgress, 500); // Debounce saving
        return () => clearTimeout(saveTimeout);
    }, [essayText, saveProgress]);
    
    useEffect(() => {
        const onPaste = (e: ClipboardEvent) => {
            dispatchToast("CẢNH BÁO: CHỨC NĂNG DÁN (PASTE) ĐÃ BỊ KHOÁ TRONG QUY CHẾ THI!", "info");
            e.preventDefault();
        };
        
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === 'v' || e.key === 'V')) {
                dispatchToast("CẢNH BÁO: CHỨC NĂNG DÁN (PASTE) ĐÃ BỊ KHOÁ TRONG QUY CHẾ THI!", "info");
                e.preventDefault();
            }
        };

        const onVisibilityChange = () => {
            if (document.hidden) {
                cheatCountRef.current++;
                dispatchToast(`CẢNH BÁO: BẠN VỪA RỜI KHỎI TAB LÀM BÀI! (Lần ${cheatCountRef.current}/2)`, "info");
                if (cheatCountRef.current >= 2) {
                    localStorage.removeItem(LOCAL_STORAGE_KEY);
                    dispatchToast('BẠN ĐÃ VI PHẠM QUY CHẾ 2 LẦN. BÀI THI BỊ HỦY!', "info");
                    setTimeout(() => window.location.reload(), 4000);
                }
            }
        };

        const onMouseLeave = (e: MouseEvent) => {
            // Ignore if mouse leaves onto tooltips, only trigger if it exits viewport
            if (e.clientY <= 0 || e.clientX <= 0 || (e.clientX >= window.innerWidth || e.clientY >= window.innerHeight)) {
                cheatCountRef.current++;
                dispatchToast(`CẢNH BÁO: BẠN VỪA DI CHUỘT RA KHỎI KHUNG HÌNH LÀM BÀI! (Lần ${cheatCountRef.current}/2)`, "info");
                if (cheatCountRef.current >= 2) {
                    localStorage.removeItem(LOCAL_STORAGE_KEY);
                    dispatchToast('BẠN ĐÃ VI PHẠM QUY CHẾ 2 LẦN. BÀI THI BỊ HỦY!', "info");
                    setTimeout(() => window.location.reload(), 4000);
                }
            }
        };

        const textarea = document.getElementById('essay-input');
        if (textarea) {
            textarea.addEventListener('paste', onPaste as EventListener);
            textarea.addEventListener('keydown', onKeyDown as EventListener);
        }
        document.addEventListener('visibilitychange', onVisibilityChange);
        document.addEventListener('mouseleave', onMouseLeave);

        return () => {
            if (textarea) {
                textarea.removeEventListener('paste', onPaste as EventListener);
                textarea.removeEventListener('keydown', onKeyDown as EventListener);
            }
            document.removeEventListener('visibilitychange', onVisibilityChange);
            document.removeEventListener('mouseleave', onMouseLeave);
        };
    }, []);
    
    const handleSubmitClick = () => {
        const totalWords = essayText.trim().split(/\s+/).filter(Boolean).length;
        if (totalWords < 250) {
            dispatchToast(`Bài viết của bạn mới có ${totalWords} từ. Cần đạt tối thiểu 250 từ.`, "info");
            return;
        }
        const paragraphs = essayText.trim().split(/\n+/).filter(p => p.trim() !== '');
        if (paragraphs.length < 4) {
            dispatchToast(`Bài viết của bạn đang có ${paragraphs.length} đoạn. Cần có đủ ít nhất 4 đoạn.`, "info");
            return;
        }
        
        setIsConfirmModalVisible(true);
    };
    
    const handleConfirmSubmit = () => {
        setIsConfirmModalVisible(false);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        onSubmit(essayText);
    };

    return (
        <div className="activity-container">
            <ConfirmationModal
                show={isConfirmModalVisible}
                onClose={() => setIsConfirmModalVisible(false)}
                onConfirm={handleConfirmSubmit}
                title="Xác nhận Nộp bài"
                message="Bạn có chắc chắn muốn nộp bài không? Bạn sẽ không thể chỉnh sửa sau khi nộp."
                confirmText="Nộp bài"
                cancelText="Xem lại"
            />
            <div className="writing-environment">
                <div className="stats-group">
                    <div id="timer" style={{color: timerColor}}>
                        {timer}
                    </div>
                    <div className="word-count-container">
                        <div id="word-count">{wordCount} / 250+ từ</div>
                        <div className="word-count-progress-container">
                            <div 
                                className={`word-count-progress-bar ${wordCount >= 250 ? 'complete' : ''}`}
                                style={{ width: `${Math.min(100, (wordCount / 250) * 100)}%` }}
                            ></div>
                        </div>
                    </div>
                </div>
                <button onClick={handleSubmitClick} className="btn" disabled={isSubmitting}>
                    {isSubmitting ? "Đang chấm..." : "Nộp bài"}
                </button>
            </div>
            
            <div id="question-display">
                {taskQuestion}
            </div>

            <textarea 
                id="essay-input"
                value={essayText}
                onChange={e => setEssayText(e.target.value)}
                spellCheck="false" 
                placeholder="Bắt đầu viết bài luận của bạn ở đây..."
                disabled={isSubmitting}
            />
        </div>
    );
};

export default WritingArea;
