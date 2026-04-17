import React, { useState } from 'react';
import type { StudentInfo, WritingConfig, TaskInfo } from '../../types';
import { questionBank as defaultQuestionBank } from '../../constants';
import { sendTestSubmission } from '../../services/sheetService';

interface StudentInfoModalProps {
    questionBank: Record<string, string[]>;
    onStart: (studentInfo: StudentInfo, writingConfig: WritingConfig, taskInfo: TaskInfo) => void;
    onViewHistory: () => void;
}

const StudentInfoModal: React.FC<StudentInfoModalProps> = ({ questionBank, onStart, onViewHistory }) => {
    const [email, setEmail] = useState('');
    const [question, setQuestion] = useState('');
    const [topic, setTopic] = useState('');
    
    // We can keep default configurations hidden
    const targetGrammar = 8;
    const targetVocab = 10;
    const targetBand = '6.5';
    
    // Status state for explicit feedback
    const [testStatus, setTestStatus] = useState<{ type: 'idle' | 'loading' | 'success' | 'error', message: string }>({ type: 'idle', message: '' });

    const handleGetRandomQuestion = () => {
        let questions: string[] = [];
        if (topic && questionBank[topic]) {
            questions = questionBank[topic];
        } else {
            questions = Object.values(defaultQuestionBank).reduce<string[]>((acc, val) => acc.concat(val), []);
        }
        if (questions.length > 0) {
            const randomIndex = Math.floor(Math.random() * questions.length);
            setQuestion(questions[randomIndex]);
            const randomBtnUsage = JSON.parse(localStorage.getItem('randomBtnUsage') || '0');
            localStorage.setItem('randomBtnUsage', JSON.stringify(randomBtnUsage + 1));
        }
    };
    
    const handleSubmit = () => {
        if (!email) {
            alert('Vui lòng nhập email.');
            return;
        }
        if (!question) {
            alert('Vui lòng nhập hoặc chọn một Đề bài.');
            return;
        }

        const studentInfo: StudentInfo = { 
            name: email, 
            className: 'Khách', 
            apiKey: null, 
            useSharedKeys: true 
        };
        
        const writingConfig: WritingConfig = {
            targetGrammarErrors: targetGrammar,
            targetVocabErrors: targetVocab,
            targetBandScore: targetBand,
        };
        onStart(studentInfo, writingConfig, { question, assignmentId: null });
    };

    const dispatchToast = (message: string, type: 'success' | 'info' = 'info') => {
        window.dispatchEvent(new CustomEvent('show-toast', { detail: { message, type } }));
    };

    const handleTestSubmit = async () => {
        if (testStatus.type === 'loading') return;
        
        setTestStatus({ type: 'loading', message: 'Đang gửi...' });
        // Also show toast for consistency
        dispatchToast('Đang gửi tín hiệu kiểm tra tới Server...', 'info');
        
        try {
            await sendTestSubmission();
            setTestStatus({ type: 'success', message: 'Đã gửi thành công!' });
            dispatchToast('Đã gửi xong! Hãy kiểm tra Google Sheet của bạn.', 'success');
        } catch (error: any) {
            console.error("Test submission failed:", error);
            const errorMsg = error.message === 'Failed to fetch' 
                ? 'Lỗi mạng hoặc bị chặn (CORS/AdBlock).' 
                : 'Không gửi được dữ liệu.';
            setTestStatus({ type: 'error', message: errorMsg });
            dispatchToast('Lỗi kết nối mạng. Không gửi được.', 'info');
        }
    };


    return (
        <div className="modal-overlay" style={{background: 'rgba(0,0,0,0.8)'}}>
            <div className="modal-content">
                <h3>Luyện tập IELTS Writing Task 2</h3>
                <p>Vui lòng nhập email và đề bài để bắt đầu.</p>

                <div className="modal-grid" style={{marginTop: '20px'}}>
                    <div data-tour-id="step-1" style={{gridColumn: '1 / span 2'}}>
                        <label htmlFor="student-email">Email (Bắt buộc):</label>
                        <input type="email" id="student-email" value={email} onChange={e => setEmail(e.target.value)} className="blank-input" placeholder="nguyenvana@gmail.com"/>

                        <label htmlFor="task2-question" data-tour-id="step-2">Câu hỏi (Đề bài) Task 2:</label>
                        <div>
                            <select id="topic-select" value={topic} onChange={e => setTopic(e.target.value)} style={{width: '100%', padding: '8px', fontSize: '1rem', borderRadius: '4px', border: '1px solid var(--border-color)'}}>
                                <option value="">-- Chọn chủ đề (hoặc để trống để lấy ngẫu nhiên) --</option>
                                {Object.keys(questionBank).map(topicName => (
                                    <option key={topicName} value={topicName}>{topicName}</option>
                                ))}
                            </select>
                            <button onClick={handleGetRandomQuestion} style={{width: '100%', padding: '10px', marginTop: '10px', backgroundColor: 'var(--hin-gold-dark)', border: 'none', color: '#333', fontWeight: 'bold', borderRadius: '4px', cursor: 'pointer'}}>Lấy một đề bài ngẫu nhiên</button>
                        </div>
                        <textarea id="task2-question" value={question} onChange={e => setQuestion(e.target.value)} placeholder="Nhập đề bài của bạn ở đây..."></textarea>
                    </div>
                </div>

                <div style={{ marginTop: '20px', padding: '15px', backgroundColor: '#ffeeba', color: '#856404', borderRadius: '8px', border: '1px solid #ffeeba' }}>
                    <strong>Quy chế thi & Cảnh báo gian lận:</strong>
                    <ul style={{ paddingLeft: '20px', marginTop: '10px' }}>
                        <li>Thời gian làm bài: <strong>40 phút</strong>. Hết thời gian bài sẽ tự động nộp.</li>
                        <li><strong>Cấm copy/paste (Ctrl+V)</strong> nội dung từ bên ngoài.</li>
                        <li><strong>Chế độ chống gian lận luôn BẬT:</strong> Hệ thống sẽ cảnh báo khi bạn chuyển tab hoặc di chuột ra khỏi màn hình ứng dụng thi.</li>
                        <li>Nếu vi phạm quy chế <strong>2 lần</strong>, bài thi sẽ bị hủy và tải lại.</li>
                    </ul>
                </div>

                <div className="modal-actions grid-col-span-2" data-tour-id="step-4" style={{ alignItems: 'center', marginTop: '25px', display: 'flex', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={handleTestSubmit} className="btn btn-secondary" disabled={testStatus.type === 'loading'}>
                            {testStatus.type === 'loading' ? 'Đang gửi...' : 'Test Sync'}
                        </button>
                        <button onClick={onViewHistory} className="btn" style={{ backgroundColor: 'var(--hin-blue)'}}>
                            <i className="fas fa-history mr-2"></i> Lịch sử làm bài
                        </button>
                    </div>
                    <button onClick={handleSubmit} className="btn" style={{ fontSize: '1.1rem', padding: '12px 30px' }}>
                        Bắt đầu
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StudentInfoModal;