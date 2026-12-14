import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" style={{ padding: 24, textAlign: 'center', fontFamily: 'sans-serif' }}>
          <h2>حدث خطأ غير متوقع</h2>
          <p>بياناتك محفوظة بأمان في الجهاز.</p>
          <button onClick={() => window.location.reload()} style={{ padding: '12px 24px', borderRadius: 10, border: 'none', background: '#0f766e', color: '#fff', fontWeight: 700 }}>
            إعادة تشغيل التطبيق
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
