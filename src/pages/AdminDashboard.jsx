import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
    fetchTransactions, 
    createTransaction, 
    createBulkTransactions, 
    deleteTransaction, 
    updateTransaction, 
    deleteAllTransactions 
} from '../lib/api';
import { 
    Trash2, Upload, Award, Printer, Download, Target, FileSpreadsheet 
} from 'lucide-react';
import { normalizeCategory, formatNumberInput } from '../utils/format';
import {
    filterDashboardTransactions,
    buildDashboardChartData,
    buildCategoryBreakdown,
} from '../utils/dashboardChartData';
import { scanReceiptImage } from '../utils/receiptScanner';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import { PLAN_CODES, getPlanConfig, SUPPORT_EMAIL } from '../config/plans.config';
import {
    checkCustomCategoryAccess,
    checkBudgetAccess,
    checkChartAccess,
    filterTransactionsByHistory,
} from '../utils/planPolicy';
import { 
    getUserSubscriptionStatus, 
    recordUserLoginOrRegister,
    checkFeatureAccess, 
    consumeFeatureQuota,
    fetchHistorySummary,
    parseServerLimitError,
    adminConfirmPayment,
    adminCancelPayment,
    adminRevokePremium,
    adminEditUserSubscription,
    adminDeleteUserSubscription,
    isSuperAdmin,
    SUPER_ADMIN_EMAIL,
    fetchPlans, 
    fetchUsageLimits,
    fetchAdminData,
    DEFAULT_PLANS,
    DEFAULT_LIMITS 
} from '../utils/subscriptionEngine';
import { fetchUserBudgets, saveCategoryBudget, deleteCategoryBudget } from '../utils/budgetEngine';
import { exportToPdf } from '../utils/pdfExport';
import { exportTransactionsToExcel, parseExcelTransactions } from '../utils/excelEngine';
import { exportTransactionsToCsv } from '../utils/csvExport';
import { validateTransaction } from '../schemas/transactionSchema';
import { parseSafeDate } from '../utils/calculations';

// Modular Sub-components (Conforming to HANDBOOK_CLEANCODE.md Section 4.1)
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { TransactionStatsCards } from '../components/dashboard/TransactionStatsCards';
import { TransactionFilterBar } from '../components/dashboard/TransactionFilterBar';
import { TransactionForm } from '../components/dashboard/TransactionForm';
import { TransactionTable } from '../components/dashboard/TransactionTable';
import { DashboardCharts } from '../components/dashboard/DashboardCharts';
import { FinancialReportsView } from '../components/dashboard/FinancialReportsView';
import { DashboardAdminUserTable } from '../components/dashboard/DashboardAdminUserTable';
import { EditUserModal } from '../components/dashboard/EditUserModal';
import { LimitModal } from '../components/dashboard/LimitModal';
import { PlanStatusBanners } from '../components/dashboard/PlanStatusBanners';
import { ProfileSettingsView } from '../components/dashboard/ProfileSettingsView';
import { MobileBottomNav } from '../components/dashboard/MobileBottomNav';
import { MobileHomeOverview } from '../components/dashboard/MobileHomeOverview';
import { MobileAnalyticsView } from '../components/dashboard/MobileAnalyticsView';
import { BudgetManager } from '../components/BudgetManager';
import { AdminSubscriptionCenter } from '../components/AdminSubscriptionCenter';

import { motion, AnimatePresence } from 'framer-motion';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    PointElement,
    LineElement,
    ArcElement,
} from 'chart.js';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    PointElement,
    LineElement,
    ArcElement
);

const AdminDashboard = () => {
    const { t, lang } = useLanguage();
    usePageTitle('adminDashboard');

    // Navigation & View States
    const [activeTab, setActiveTab] = useState('dashboard');
    const [activePeriod, setActivePeriod] = useState('month');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [currentTime, setCurrentTime] = useState(new Date());

    // Financial Data States
    const [transactions, setTransactions] = useState([]);
    const [budgets, setBudgets] = useState({});
    const currency = 'IDR';
    const exchangeRate = 16200;

    // Form States
    const [editingId, setEditingId] = useState(null);
    const [isCustomCategory, setIsCustomCategory] = useState(false);
    const [formData, setFormData] = useState({
        type: 'pengeluaran',
        category: '',
        amount: '',
        description: '',
        date: new Date().toISOString().split('T')[0]
    });

    // Receipt Scanner State
    const [isScanningReceipt, setIsScanningReceipt] = useState(false);
    const [scanProgress, setScanProgress] = useState('');

    // Feedback & Modals
    const [toast, setToast] = useState(null);
    const [limitModal, setLimitModal] = useState(null);

    // Auth & Subscription States
    const [user, setUser] = useState(null);
    const [userSub, setUserSub] = useState(null);
    const [_usageLimits, setUsageLimits] = useState(DEFAULT_LIMITS);
    const [_plans, setPlans] = useState(DEFAULT_PLANS);
    const [chartMode, setChartMode] = useState('basic');
    const [historySummary, setHistorySummary] = useState(null);
    const [allSubscriptions, setAllSubscriptions] = useState([]);
    const [allOrders, setAllOrders] = useState([]);
    const [isConfirmingOrder, setIsConfirmingOrder] = useState(null);

    // Super Admin Edit User Modal
    const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
    const [editUserForm, setEditUserForm] = useState({
        userId: '',
        userEmail: '',
        planCode: 'FREE',
        subscriptionStatus: 'FREE',
        subscriptionEnd: '',
        note: ''
    });

    // Profile Settings
    const [profileData, setProfileData] = useState({ email: '', fullName: '', newPassword: '' });
    const [profileMessage, setProfileMessage] = useState('');

    // File input refs
    const fileInputRef = useRef(null);
    const receiptInputRef = useRef(null);

    const isAdminUtama = isSuperAdmin(user?.email);

    // Helpers
    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    const displayCurrency = (amount) => {
        const num = Number(amount) || 0;
        if (currency === 'USD') {
            const usd = num / exchangeRate;
            return `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
        return `Rp ${num.toLocaleString('id-ID')}`;
    };

    const displayDate = (dateString) => {
        if (!dateString) return '-';
        const d = parseSafeDate(dateString);
        return d.toLocaleDateString(currency === 'USD' ? 'en-US' : 'id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    };

    const getCategoryLabel = (cat) => {
        if (!cat) return '-';
        const raw = cat.toLowerCase();
        const key = `categories.${raw}`;
        const translated = t(key);
        return translated !== key ? translated : (cat.charAt(0).toUpperCase() + cat.slice(1));
    };

    const getWeekdayLabel = (dateString, isShort = false) => {
        if (!dateString) return '';
        const d = parseSafeDate(dateString);
        return d.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
            weekday: isShort ? 'short' : 'long'
        });
    };

    const userTimezoneLabel = (() => {
        try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
            if (currency === 'USD') {
                return tz.replace('_', ' ');
            }
            if (tz.includes('Makassar') || tz.includes('Ujung_Pandang')) return 'WITA';
            if (tz.includes('Jayapura')) return 'WIT';
            return 'WIB';
        } catch {
            return currency === 'USD' ? 'UTC' : 'WIB';
        }
    })();

    // Initial Data Loader
    const loadInitialData = async () => {
        setLoading(true);
        try {
            const { data: { user: authUser } } = await supabase.auth.getUser();
            if (!authUser) {
                window.location.href = '/login';
                return;
            }
            setUser(authUser);
            await recordUserLoginOrRegister(authUser);
            setProfileData({
                email: authUser.email || '',
                fullName: authUser.user_metadata?.full_name || '',
                newPassword: ''
            });

            const txData = await fetchTransactions();
            const txList = Array.isArray(txData) ? txData : [];
            setTransactions(txList);

            const [subStatus, activePlans, limits, budgetMap, histSummary] = await Promise.all([
                getUserSubscriptionStatus(authUser.id, authUser.email),
                fetchPlans(),
                fetchUsageLimits(),
                fetchUserBudgets(authUser.id),
                fetchHistorySummary(authUser, txList),
            ]);

            setUserSub(subStatus);
            setPlans(activePlans);
            setUsageLimits(limits);
            setBudgets(budgetMap);
            setHistorySummary(histSummary);

            if (isSuperAdmin(authUser.email)) {
                const adminData = await fetchAdminData();
                setAllSubscriptions(adminData.subscriptions || []);
                setAllOrders(adminData.orders || []);
            }
        } catch (error) {
            console.error('Error loading initial data:', error);
            showToast('Gagal memuat data.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadInitialData();
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Transaction Form Handlers
    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const rawDigits = Number(formData.amount.toString().replace(/\D/g, '')) || 0;
        const amountCleaned = currency === 'USD' ? Math.round(rawDigits * exchangeRate) : rawDigits;

        const rawDataToValidate = {
            type: formData.type,
            category: (isCustomCategory && formData.category.trim() !== '')
                ? formData.category.trim()
                : normalizeCategory(formData.category.trim(), formData.type, isCustomCategory),
            amount: amountCleaned,
            date: formData.date,
            description: formData.description ? formData.description.trim().toLowerCase() : ''
        };

        // Zod validation per clean code handbook
        const validation = validateTransaction(rawDataToValidate);
        if (!validation.success) {
            showToast(validation.error || 'Data transaksi tidak valid.', 'error');
            return;
        }

        if (!editingId) {
            const access = await checkFeatureAccess(user, 'transaction', {
                transactions,
                targetDate: validation.data.date,
            });
            if (!access.allowed) {
                setLimitModal({
                    title: 'Batas Transaksi Bulanan Tercapai',
                    message: access.message || `Pengguna FREE memiliki batas ${access.limit} transaksi per bulan. Tingkatkan paket untuk transaksi tanpa batas.`,
                });
                return;
            }
        }

        const effectiveCode = isAdminUtama ? PLAN_CODES.LIFETIME : (userSub?.plan_code || PLAN_CODES.FREE);
        const catAccess = checkCustomCategoryAccess({
            planCode: effectiveCode,
            category: validation.data.category,
            existingTransactions: transactions,
        });
        if (!catAccess.allowed) {
            setLimitModal({
                title: 'Batas Kategori Kustom Tercapai',
                message: catAccess.message,
            });
            return;
        }

        setIsSubmitting(true);
        try {
            if (editingId) {
                await updateTransaction(editingId, validation.data);
                showToast('Transaksi berhasil diperbarui!');
            } else {
                await createTransaction(validation.data);
                showToast('Transaksi berhasil ditambahkan!');
            }

            setFormData({
                type: 'pengeluaran',
                category: '',
                amount: '',
                description: '',
                date: new Date().toISOString().split('T')[0]
            });
            setEditingId(null);
            setIsCustomCategory(false);
            const freshData = await fetchTransactions();
            setTransactions(Array.isArray(freshData) ? freshData : []);
            if (activeTab === 'dashboard') {
                setActiveTab('transactions');
            }
        } catch (error) {
            console.error('Error submitting transaction:', error);
            const parsed = parseServerLimitError(error);
            if (parsed.isPlanError) {
                setLimitModal({
                    title: 'Batas Paket Tercapai',
                    message: parsed.message,
                });
            } else {
                showToast('Gagal menyimpan transaksi.', 'error');
            }
        } finally {
            setIsSubmitting(false);
        }
        window.scrollTo(0, 0);
    };

    const handleEdit = (tx) => {
        if (!tx) return;
        setActiveTab('transactions');
        setEditingId(tx.id);
        setFormData({
            type: tx.type,
            category: tx.category || '',
            amount: formatNumberInput(currency === 'USD' ? Math.round(Number(tx.amount) / exchangeRate) : tx.amount) || '',
            description: tx.description || '',
            date: tx.date || new Date().toISOString().split('T')[0]
        });
        setIsCustomCategory(!CATEGORIES_MAP[tx.category?.toLowerCase()]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Apakah Anda yakin ingin menghapus transaksi ini?')) return;
        try {
            await deleteTransaction(id);
            setTransactions(prev => prev.filter(t => t.id !== id));
            showToast('Transaksi berhasil dihapus.');
        } catch (error) {
            console.error('Error deleting transaction:', error);
            showToast('Gagal menghapus transaksi.', 'error');
        }
    };

    const handleDeleteAllTransactions = async () => {
        if (!window.confirm('PERINGATAN: Seluruh riwayat transaksi Anda akan dihapus permanen! Lanjutkan?')) return;
        setIsSubmitting(true);
        try {
            await deleteAllTransactions();
            setTransactions([]);
            showToast('Seluruh riwayat transaksi berhasil dibersihkan.');
        } catch (error) {
            console.error('Error deleting all transactions:', error);
            showToast('Gagal menghapus data transaksi.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Receipt OCR Upload
    const handleReceiptPhotoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file || isScanningReceipt) return;

        const requestId = (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : `ocr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        setIsScanningReceipt(true);
        setScanProgress('Memeriksa kuota OCR...');
        try {
            const quotaRes = await consumeFeatureQuota(user, 'ocr', requestId, { fileName: file.name });
            if (!quotaRes.allowed) {
                setLimitModal({
                    title: 'Kuota Scan OCR Tercapai',
                    message: quotaRes.message || 'Kuota scan bulan ini habis. Tingkatkan paket untuk menambah kuota.',
                });
                return;
            }

            setActiveTab('transactions');
            setScanProgress('Mempersiapkan OCR...');
            const scanResult = await scanReceiptImage(file, (p) => setScanProgress(p));
            const amountVal = Number(scanResult?.amount || 0);
            const hasDetectedText = Boolean(scanResult?.rawText && scanResult.rawText.trim().length > 0);
            if (amountVal > 0 || hasDetectedText) {
                setFormData(prev => ({
                    ...prev,
                    type: scanResult.type || 'pengeluaran',
                    amount: amountVal > 0 ? formatNumberInput(currency === 'USD' ? Math.round(amountVal / exchangeRate) : amountVal) : prev.amount,
                    date: scanResult.date || prev.date,
                    category: scanResult.category || 'belanja',
                    description: scanResult.description && scanResult.description !== '-' ? scanResult.description : prev.description
                }));
                if (amountVal > 0) {
                    showToast(`Nota terdeteksi! Kategori: ${scanResult.category || 'Belanja'}`);
                } else {
                    showToast('Teks nota terbaca, silakan lengkapi nominal secara manual.', 'error');
                }
            } else {
                showToast('Tidak dapat membaca teks pada foto nota. Pastikan foto jelas dan tidak buram.', 'error');
            }
        } catch (error) {
            console.error('Error OCR receipt scan:', error);
            const parsed = parseServerLimitError(error);
            if (parsed.isPlanError) {
                setLimitModal({ title: 'Kuota Scan OCR Tercapai', message: parsed.message });
            } else {
                showToast('Gagal memindai nota.', 'error');
            }
        } finally {
            setIsScanningReceipt(false);
            setScanProgress('');
            e.target.value = null;
        }
    };

    // Budget Engine Handlers
    const handleSaveBudget = async (category, limit) => {
        if (!user) return;
        const effectiveCode = isAdminUtama ? PLAN_CODES.LIFETIME : (userSub?.plan_code || PLAN_CODES.FREE);
        const isEditingExisting = Object.prototype.hasOwnProperty.call(budgets, category);
        const access = checkBudgetAccess({
            planCode: effectiveCode,
            currentBudgetCount: Object.keys(budgets).length,
            isEditingExisting,
        });
        if (!access.allowed) {
            const err = new Error(access.message);
            err.isPlanError = true;
            err.code = access.code;
            throw err;
        }

        try {
            await saveCategoryBudget(user.id, category, limit);
            const updated = await fetchUserBudgets(user.id);
            setBudgets(updated);
        } catch (error) {
            const parsed = parseServerLimitError(error);
            if (parsed.isPlanError) {
                const err = new Error(parsed.message);
                err.isPlanError = true;
                err.code = parsed.code;
                throw err;
            }
            throw error;
        }
    };

    const handleDeleteBudget = async (category) => {
        if (!user) return;
        await deleteCategoryBudget(user.id, category);
        const updated = await fetchUserBudgets(user.id);
        setBudgets(updated);
    };

    // Excel & CSV Export + Import
    const handleExportExcel = async () => {
        try {
            const quotaRes = await consumeFeatureQuota(user, 'export_xlsx');
            if (!quotaRes.allowed) {
                setLimitModal({
                    title: 'Ekspor Excel Terbatas',
                    message: quotaRes.message || 'Ekspor laporan tersedia mulai paket 1 Bulan. Tingkatkan paket untuk mengekspor data Anda.',
                });
                return;
            }

            await exportTransactionsToExcel({
                transactions: filteredTransactions,
                currency,
                exchangeRate,
                userEmail: user?.email || 'admin@keuangan.id',
                displayDateFn: displayDate,
                ChartJS
            });

            showToast(t('export.success') || 'Laporan Excel berhasil diekspor!');
        } catch (error) {
            console.error('Error exporting to excel:', error);
            showToast(t('export.failed') || 'Gagal mengekspor laporan excel.', 'error');
        }
    };

    const handleExportCsv = async () => {
        try {
            const quotaRes = await consumeFeatureQuota(user, 'export_csv');
            if (!quotaRes.allowed) {
                setLimitModal({
                    title: 'Ekspor CSV Mulai Paket 1 Tahun',
                    message: quotaRes.message || 'Ekspor format CSV tersedia mulai paket 1 Tahun.',
                });
                return;
            }

            if (!filteredTransactions || filteredTransactions.length === 0) {
                showToast('Tidak ada transaksi untuk diekspor ke CSV.', 'error');
                return;
            }

            exportTransactionsToCsv({
                transactions: filteredTransactions,
                currency,
                exchangeRate,
            });
            showToast('Laporan CSV berhasil diunduh!');
        } catch (error) {
            console.error('Error exporting CSV:', error);
            showToast('Gagal mengekspor laporan CSV.', 'error');
        }
    };

    const handleUploadExcel = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsSubmitting(true);
        try {
            const { transactionsToImport, skippedCount } = await parseExcelTransactions({
                file,
                existingTransactions: transactions,
                currency,
                exchangeRate
            });

            if (transactionsToImport.length === 0) {
                if (skippedCount > 0) {
                    showToast(`Semua (${skippedCount}) transaksi di file Excel sudah ada di sistem (duplikat diabaikan).`, 'error');
                } else {
                    showToast('Tidak ada transaksi valid yang ditemukan dalam file.', 'error');
                }
                return;
            }

            await createBulkTransactions(transactionsToImport);
            const fresh = await fetchTransactions();
            setTransactions(Array.isArray(fresh) ? fresh : []);

            let msg = `Berhasil mengimpor ${transactionsToImport.length} transaksi!`;
            if (skippedCount > 0) msg += ` (${skippedCount} duplikat diabaikan)`;
            showToast(msg);
        } catch (error) {
            console.error('Error importing excel:', error);
            showToast('Gagal memproses file Excel.', 'error');
        } finally {
            setIsSubmitting(false);
            e.target.value = null;
        }
    };

    const handleExportPdf = async () => {
        const pdfFeatureType = (activePeriod === 'year' || activePeriod === 'all')
            ? 'export_pdf_yearly'
            : 'export_pdf_monthly';
        const quotaRes = await consumeFeatureQuota(user, pdfFeatureType);
        if (!quotaRes.allowed) {
            setLimitModal({
                title: 'Akses Ekspor PDF Terbatas',
                message: quotaRes.message || 'Ekspor PDF tersedia mulai paket 1 Bulan.',
            });
            return;
        }

        if (!filteredTransactions || filteredTransactions.length === 0) {
            showToast('Tidak ada transaksi untuk diekspor ke PDF.', 'error');
            return;
        }
        setIsExportingPdf(true);
        try {
            await exportToPdf({
                transactions: filteredTransactions,
                currency,
                exchangeRate,
                activePeriod,
                userEmail: user?.email || 'admin@keuangan.id'
            });
            showToast('Laporan PDF berhasil diunduh!');
        } catch (error) {
            console.error('Error exporting to PDF:', error);
            showToast('Gagal membuat laporan PDF.', 'error');
        } finally {
            setIsExportingPdf(false);
        }
    };

    // Super Admin Order & Subscription Handlers
    const handleConfirmPayment = async (orderId) => {
        setIsConfirmingOrder(orderId);
        try {
            const result = await adminConfirmPayment(orderId, user?.id);
            if (result.success) {
                showToast('Pembayaran berhasil dikonfirmasi! Langganan user telah diaktifkan.');
                const adminData = await fetchAdminData();
                setAllSubscriptions(adminData.subscriptions || []);
                setAllOrders(adminData.orders || []);
            } else {
                showToast(result.error || 'Gagal mengonfirmasi pembayaran.', 'error');
            }
        } catch (err) {
            console.error('Error confirming payment:', err);
            showToast('Terjadi kesalahan.', 'error');
        } finally {
            setIsConfirmingOrder(null);
        }
    };

    const handleCancelOrder = async (orderId) => {
        if (!window.confirm('Tolak pesanan ini?')) return;
        try {
            const result = await adminCancelPayment(orderId, 'Ditolak oleh admin');
            if (result.success) {
                showToast('Pesanan berhasil dibatalkan.');
                const adminData = await fetchAdminData();
                setAllOrders(adminData.orders || []);
            } else {
                showToast(result.error || 'Gagal membatalkan pesanan.', 'error');
            }
        } catch (err) {
            console.error('Error cancelling order:', err);
            showToast('Terjadi kesalahan.', 'error');
        }
    };

    const handleRevokePremium = async (userId, userEmail) => {
        if (!window.confirm(`Cabut status Premium dari ${userEmail}?`)) return;
        try {
            const result = await adminRevokePremium(userId);
            if (result.success) {
                showToast(`Status Premium ${userEmail} berhasil dicabut.`);
                const adminData = await fetchAdminData();
                setAllSubscriptions(adminData.subscriptions || []);
            } else {
                showToast(result.error || 'Gagal mencabut langganan.', 'error');
            }
        } catch (err) {
            console.error('Error revoking premium:', err);
            showToast('Terjadi kesalahan.', 'error');
        }
    };

    const handleOpenEditUserModal = (targetUser) => {
        if (targetUser) {
            setEditUserForm({
                userId: targetUser.user_id || '',
                userEmail: targetUser.user_email || '',
                planCode: targetUser.plan_code || 'FREE',
                subscriptionStatus: targetUser.subscription_status || 'FREE',
                subscriptionEnd: targetUser.subscription_end ? targetUser.subscription_end.split('T')[0] : '',
                note: ''
            });
        } else {
            setEditUserForm({
                userId: '',
                userEmail: '',
                planCode: 'PREMIUM_MONTHLY',
                subscriptionStatus: 'ACTIVE',
                subscriptionEnd: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
                note: 'Diberikan langsung oleh Super Admin'
            });
        }
        setIsEditUserModalOpen(true);
    };

    const handleSaveEditUser = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const result = await adminEditUserSubscription({
                userId: editUserForm.userId,
                userEmail: editUserForm.userEmail,
                planCode: editUserForm.planCode,
                subscriptionStatus: editUserForm.subscriptionStatus,
                subscriptionEnd: editUserForm.subscriptionEnd || null,
                note: editUserForm.note
            });
            if (result.success) {
                showToast('Data langganan user berhasil diperbarui!');
                setIsEditUserModalOpen(false);
                const adminData = await fetchAdminData();
                setAllSubscriptions(adminData.subscriptions || []);
            } else {
                showToast(result.error || 'Gagal menyimpan data user.', 'error');
            }
        } catch (err) {
            console.error('Error saving user edit:', err);
            showToast('Terjadi kesalahan.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteUser = async (userId, userEmail) => {
        if (!window.confirm(`PERINGATAN KERAS: Hapus akun ${userEmail} dan seluruh riwayatnya?`)) return;
        try {
            const result = await adminDeleteUserSubscription(userId);
            if (result.success) {
                showToast(`User ${userEmail} berhasil dihapus.`);
                const adminData = await fetchAdminData();
                setAllSubscriptions(adminData.subscriptions || []);
            } else {
                showToast(result.error || 'Gagal menghapus user.', 'error');
            }
        } catch (err) {
            console.error('Error deleting user:', err);
            showToast('Terjadi kesalahan.', 'error');
        }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        try {
            const updates = { data: { full_name: profileData.fullName } };
            if (profileData.newPassword) updates.password = profileData.newPassword;
            const { error } = await supabase.auth.updateUser(updates);
            if (error) throw error;
            setProfileMessage('Profil berhasil diperbarui.');
            setTimeout(() => setProfileMessage(''), 3000);
        } catch (error) {
            console.error('Error updating profile:', error);
            setProfileMessage('Gagal memperbarui profil: ' + error.message);
        }
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        window.location.href = '/login';
    };

    const effectivePlanCode = isAdminUtama
        ? PLAN_CODES.LIFETIME
        : (userSub?.plan_code || PLAN_CODES.FREE);
    const planEntitlements = getPlanConfig(effectivePlanCode);
    const historyCheck = filterTransactionsByHistory({
        planCode: effectivePlanCode,
        transactions,
    });
    const visibleTransactions = historyCheck.visibleTransactions;
    const hiddenHistoryCount = Math.max(historyCheck.hiddenCount, historySummary?.hidden || 0);

    // Filter Logic (never deletes user rows; only restricts visible window per plan)
    const filteredTransactions = filterDashboardTransactions(visibleTransactions, searchTerm, activePeriod);

    // Stats Calculation
    const totalIncome = filteredTransactions
        .filter(tx => tx.type === 'pemasukan')
        .reduce((acc, tx) => acc + Number(tx.amount), 0);
    const totalExpense = filteredTransactions
        .filter(tx => tx.type === 'pengeluaran')
        .reduce((acc, tx) => acc + Number(tx.amount), 0);
    const balance = totalIncome - totalExpense;

    // Line Chart Aggregation (Basic / Yearly / Compare Periods)
    const effectiveChartMode = planEntitlements.features.comparePeriods ? chartMode : 'basic';
    const chartData = buildDashboardChartData({
        effectiveChartMode,
        visibleTransactions,
        filteredTransactions,
        emptyLabel: t('public.noExpenseData') || 'Belum Ada Data',
        netCashflowLabel: t('public.netCashflow') || 'Arus Kas Bersih',
    });

    // Doughnut Chart Data
    const {
        expenseByCategory,
        topCategories,
        totalExpenseAmount,
    } = buildCategoryBreakdown(filteredTransactions);
    const doughnutLabels = Object.keys(expenseByCategory).map(cat => getCategoryLabel(cat));
    const doughnutData = Object.values(expenseByCategory);

    const colorPalette = [
        '#6366f1', '#3b82f6', '#f59e0b', '#8b5cf6',
        '#ec4899', '#ef4444', '#06b6d4', '#6b7280',
    ];

    const categoryChartData = {
        labels: doughnutLabels.length > 0 ? doughnutLabels : [t('public.noExpenseData')],
        datasets: [{
            data: doughnutData.length > 0 ? doughnutData : [1],
            backgroundColor: doughnutData.length > 0 ? [
                'rgba(99, 102, 241, 0.7)', 'rgba(59, 130, 246, 0.7)',
                'rgba(245, 158, 11, 0.7)', 'rgba(139, 92, 246, 0.7)',
                'rgba(236, 72, 153, 0.7)', 'rgba(239, 68, 68, 0.7)',
                'rgba(6, 182, 212, 0.7)', 'rgba(107, 114, 128, 0.7)'
            ] : ['rgba(229, 231, 235, 0.85)'],
            borderColor: doughnutData.length > 0 ? [
                '#6366f1', '#3b82f6', '#f59e0b', '#8b5cf6',
                '#ec4899', '#ef4444', '#06b6d4', '#6b7280'
            ] : ['#d1d5db'],
            borderWidth: 1,
        }]
    };

    const categoryChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: 'white',
                titleColor: '#111827',
                bodyColor: '#374151',
                borderColor: '#e5e7eb',
                borderWidth: 1,
                callbacks: {
                    label: (context) => {
                        if (doughnutData.length === 0) return t('public.noExpenseData');
                        const value = context.raw;
                        const total = doughnutData.reduce((a, b) => a + b, 0);
                        const percentage = ((value / total) * 100).toFixed(1);
                        return `${context.label}: ${displayCurrency(value)} (${percentage}%)`;
                    }
                }
            }
        }
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: effectiveChartMode !== 'basic' },
            tooltip: {
                backgroundColor: 'white',
                titleColor: '#111827',
                bodyColor: '#374151',
                borderColor: '#e5e7eb',
                borderWidth: 1,
                padding: 12,
                callbacks: {
                    label: (context) => {
                        const val = context.raw;
                        if (val === 0) return displayCurrency(0);
                        const sign = val > 0 ? '+' : '-';
                        return `${sign} ${displayCurrency(Math.abs(val))}`;
                    }
                }
            }
        },
        scales: {
            y: {
                grid: { color: '#f3f4f6' },
                ticks: {
                    color: '#6b7280',
                    callback: (val) => {
                        if (currency === 'USD') {
                            const usd = Number(val) / exchangeRate;
                            const absUsd = Math.abs(usd);
                            const sign = usd < 0 ? '-' : '';
                            return `${sign}$${absUsd >= 1000 ? (absUsd / 1000).toFixed(1) + 'k' : absUsd.toFixed(0)}`;
                        }
                        const absVal = Math.abs(Number(val));
                        const sign = Number(val) < 0 ? '-' : '';
                        return `${sign}Rp ${absVal >= 1000000 ? (absVal / 1000000).toFixed(1) + 'jt' : absVal >= 1000 ? (absVal / 1000).toFixed(0) + 'rb' : absVal}`;
                    }
                },
                border: { display: false, dash: [5, 5] }
            },
            x: {
                grid: { display: false },
                ticks: { color: '#6b7280' },
                border: { display: false, dash: [5, 5] }
            }
        }
    };

    return (
        <div className="min-h-screen bg-gray-50/60 text-gray-800 font-sans selection:bg-blue-100 selection:text-blue-900">
            {/* Top Navigation Bar */}
            <DashboardHeader
                user={user}
                isAdminUtama={isAdminUtama}
                userTimezoneLabel={userTimezoneLabel}
                currentTime={currentTime}
                isSidebarOpen={isSidebarOpen}
                onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
                onLogout={handleLogout}
                t={t}
                lang={lang}
            />

            {/* Layout Container */}
            <div className="pt-16 flex min-h-screen relative">
                {/* Navigation Sidebar */}
                <DashboardSidebar
                    activeTab={activeTab}
                    onSelectTab={setActiveTab}
                    isSidebarOpen={isSidebarOpen}
                    onCloseSidebar={() => setIsSidebarOpen(false)}
                    isAdminUtama={isAdminUtama}
                    pendingOrdersCount={allOrders.filter(o => o.status === 'PENDING').length}
                    t={t}
                />

                {/* Main Content Area */}
                <main className="flex-1 min-w-0 md:ml-64 bg-gray-50/60 p-4 pb-28 md:p-8 md:pb-8">
                    <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center min-h-[400px]">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                                <p className="text-gray-500 animate-pulse text-sm font-medium">{t('admin.loadingDashboard')}</p>
                            </div>
                        ) : (
                            <>
                                {/* Page Header Bar (hidden on mobile dashboard & analytics for sleek native app header) */}
                                <div className={`${(activeTab === 'dashboard' || activeTab === 'reports') ? 'hidden md:flex' : 'flex'} flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-gray-200/80 pb-5 md:pb-6`}>
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                                {t('admin.workspace')}
                                            </span>
                                            <span className="text-[10px] text-gray-500 font-mono font-medium">
                                                {t('admin.currency')}: {currency}
                                            </span>
                                        </div>
                                        <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                                            {{
                                                dashboard: t('admin.dashboardTitle'),
                                                transactions: t('admin.transactionsTitle'),
                                                budgets: t('budgets.title'),
                                                reports: t('admin.reportsTitle'),
                                                subscriptions: t('admin.subscriptionsTitle'),
                                                profile: t('admin.profileTitle')
                                            }[activeTab]}
                                        </h2>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {{
                                                dashboard: t('admin.dashboardDesc'),
                                                transactions: t('admin.transactionsDesc'),
                                                budgets: t('budgets.subtitle'),
                                                reports: t('admin.reportsDesc'),
                                                subscriptions: t('admin.subscriptionsDesc'),
                                                profile: t('admin.profileDesc')
                                            }[activeTab]}
                                        </p>
                                    </div>

                                    {activeTab === 'subscriptions' && isAdminUtama && (
                                        <button
                                            onClick={() => handleOpenEditUserModal(null)}
                                            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 text-sm font-bold rounded-lg hover:from-amber-600 hover:to-amber-700 transition shadow-lg shadow-amber-500/20"
                                        >
                                            <Award className="w-4 h-4" />
                                            + Berikan Premium (Admin)
                                        </button>
                                    )}

                                    {activeTab === 'reports' && (
                                        <div className="hidden md:flex items-center gap-2 flex-wrap">
                                            <button
                                                onClick={handleExportPdf}
                                                disabled={isExportingPdf}
                                                className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white text-sm font-bold rounded-lg hover:bg-rose-700 transition shadow-lg shadow-rose-600/20 disabled:opacity-50"
                                            >
                                                <Printer className="w-4 h-4" />
                                                <span>{isExportingPdf ? 'Mencetak...' : 'Cetak / Unduh PDF'}</span>
                                            </button>
                                            <button
                                                onClick={handleExportExcel}
                                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 transition shadow-lg shadow-blue-600/20"
                                            >
                                                <Download className="w-4 h-4" />
                                                Download Excel
                                            </button>
                                            <button
                                                onClick={handleExportCsv}
                                                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-bold rounded-lg hover:bg-emerald-700 transition shadow-lg shadow-emerald-600/20"
                                            >
                                                <FileSpreadsheet className="w-4 h-4" />
                                                Download CSV
                                            </button>
                                        </div>
                                    )}

                                    {activeTab === 'transactions' && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <input 
                                                id="excel-file-input"
                                                type="file" 
                                                accept=".xlsx, .xls" 
                                                ref={fileInputRef} 
                                                onChange={handleUploadExcel} 
                                                hidden 
                                                aria-label="Unggah file Excel"
                                            />
                                            <button
                                                onClick={() => fileInputRef.current?.click()}
                                                disabled={isSubmitting}
                                                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-bold rounded-lg hover:bg-emerald-700 transition shadow-lg shadow-emerald-600/20 disabled:opacity-70 disabled:cursor-not-allowed"
                                            >
                                                <Upload className="w-4 h-4" />
                                                {isSubmitting ? 'Memproses...' : 'Upload Excel'}
                                            </button>
                                            <button
                                                onClick={handleDeleteAllTransactions}
                                                disabled={isSubmitting || transactions.length === 0}
                                                className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white text-sm font-bold rounded-lg hover:bg-rose-700 transition shadow-lg shadow-rose-600/20 disabled:opacity-70 disabled:cursor-not-allowed"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                Hapus Semua Data
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Subscription Status & History Range Banners */}
                                <PlanStatusBanners
                                    userSub={userSub}
                                    hiddenHistoryCount={hiddenHistoryCount}
                                    historyDays={planEntitlements.limits.historyDays}
                                />

                                <AnimatePresence mode="wait">
                                    <motion.div
                                        key={activeTab}
                                        initial={{ opacity: 0, y: 15 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        transition={{ duration: 0.25, ease: 'easeInOut' }}
                                        className="space-y-8"
                                    >
                                        {/* TAB 1: DASHBOARD OVERVIEW */}
                                        {activeTab === 'dashboard' && (
                                            <div className="space-y-6">
                                                {/* Mobile / PWA Fintech Home View (< md) */}
                                                <MobileHomeOverview
                                                    balance={balance}
                                                    totalIncome={totalIncome}
                                                    totalExpense={totalExpense}
                                                    activePeriod={activePeriod}
                                                    onSelectPeriod={setActivePeriod}
                                                    recentTransactions={filteredTransactions}
                                                    displayCurrency={displayCurrency}
                                                    displayDate={displayDate}
                                                    getCategoryLabel={getCategoryLabel}
                                                    onSelectTab={setActiveTab}
                                                    onTriggerScanReceipt={() => receiptInputRef.current?.click()}
                                                />

                                                {/* Desktop Dashboard Widgets (>= md) */}
                                                <div className="hidden md:block space-y-6">
                                                    <TransactionFilterBar
                                                        activePeriod={activePeriod}
                                                        onSelectPeriod={setActivePeriod}
                                                        recordsCount={filteredTransactions.length}
                                                        t={t}
                                                    />

                                                    <TransactionStatsCards
                                                        totalIncome={totalIncome}
                                                        totalExpense={totalExpense}
                                                        balance={balance}
                                                        displayCurrency={displayCurrency}
                                                        t={t}
                                                    />

                                                    <DashboardCharts
                                                        chartOptions={chartOptions}
                                                        chartData={chartData}
                                                        categoryChartOptions={categoryChartOptions}
                                                        categoryChartData={categoryChartData}
                                                        topCategories={topCategories}
                                                        totalExpenseAmount={totalExpenseAmount}
                                                        colorPalette={colorPalette}
                                                        currency={currency}
                                                        displayCurrency={displayCurrency}
                                                        getCategoryLabel={getCategoryLabel}
                                                        t={t}
                                                        lang={lang}
                                                        chartsLevel={planEntitlements.features.chartsLevel}
                                                        comparePeriodsAllowed={planEntitlements.features.comparePeriods}
                                                        chartMode={effectiveChartMode}
                                                        onChangeChartMode={(mode) => {
                                                            const check = checkChartAccess({ planCode: effectivePlanCode, mode });
                                                            if (!check.allowed) {
                                                                setLimitModal({
                                                                    title: 'Akses Grafik Lengkap',
                                                                    message: check.message,
                                                                });
                                                                return;
                                                            }
                                                            setChartMode(mode);
                                                        }}
                                                        onLockedChartClick={(mode) => {
                                                            const check = checkChartAccess({ planCode: effectivePlanCode, mode });
                                                            setLimitModal({
                                                                title: 'Fitur Grafik Paket 1 Tahun',
                                                                message: check.message,
                                                            });
                                                        }}
                                                    />

                                                    {/* Monthly Budget Widget */}
                                                    <motion.div
                                                        initial={{ opacity: 0, y: 15 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: 0.15, duration: 0.4 }}
                                                        className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                                                    >
                                                        <div className="flex items-center gap-3.5">
                                                            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                                                <Target className="w-6 h-6" />
                                                            </div>
                                                            <div>
                                                                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                                                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                                                        {t('budgets.title')}
                                                                    </span>
                                                                    <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full">
                                                                        {Object.keys(budgets).length} {t('budgets.category')}
                                                                    </span>
                                                                </div>
                                                                <h4 className="text-base font-bold text-gray-900">
                                                                    {lang === 'en' ? 'Monthly Budget Limits & Allocation' : 'Status Batas & Alokasi Anggaran Bulanan'}
                                                                </h4>
                                                                <p className="text-xs text-gray-500">
                                                                    {t('budgets.subtitle')}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => setActiveTab('budgets')}
                                                            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center gap-2 shrink-0"
                                                        >
                                                            <Target className="w-3.5 h-3.5" />
                                                            <span>{t('budgets.addBudget')}</span>
                                                        </button>
                                                    </motion.div>
                                                </div>

                                                {/* Super Admin User Management Table */}
                                                {isAdminUtama && (
                                                    <DashboardAdminUserTable
                                                        allSubscriptions={allSubscriptions}
                                                        onOpenEditModal={handleOpenEditUserModal}
                                                        onDeleteUser={handleDeleteUser}
                                                        onNavigateToSubscriptions={() => setActiveTab('subscriptions')}
                                                        lang={lang}
                                                    />
                                                )}
                                            </div>
                                        )}

                                        {/* TAB 2: TRANSACTIONS LEDGER */}
                                        {activeTab === 'transactions' && (
                                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                                <TransactionForm
                                                    formData={formData}
                                                    setFormData={setFormData}
                                                    editingId={editingId}
                                                    onCancelEdit={() => {
                                                        setEditingId(null);
                                                        setFormData({
                                                            type: 'pengeluaran',
                                                            category: '',
                                                            amount: '',
                                                            description: '',
                                                            date: new Date().toISOString().split('T')[0]
                                                        });
                                                    }}
                                                    onSubmit={handleSubmit}
                                                    isSubmitting={isSubmitting}
                                                    currency={currency}
                                                    exchangeRate={exchangeRate}
                                                    formatNumberInput={formatNumberInput}
                                                    isCustomCategory={isCustomCategory}
                                                    setIsCustomCategory={setIsCustomCategory}
                                                    receiptInputRef={receiptInputRef}
                                                    onReceiptPhotoUpload={handleReceiptPhotoUpload}
                                                    isScanningReceipt={isScanningReceipt}
                                                    scanProgress={scanProgress}
                                                    t={t}
                                                />

                                                <TransactionTable
                                                    transactions={filteredTransactions}
                                                    loading={loading}
                                                    searchTerm={searchTerm}
                                                    onSearchChange={setSearchTerm}
                                                    onEdit={handleEdit}
                                                    onDelete={handleDelete}
                                                    displayDate={displayDate}
                                                    displayCurrency={displayCurrency}
                                                    getCategoryLabel={getCategoryLabel}
                                                    getWeekdayLabel={getWeekdayLabel}
                                                    currency={currency}
                                                    t={t}
                                                />
                                            </div>
                                        )}

                                        {/* TAB 3: BUDGET MANAGER */}
                                        {activeTab === 'budgets' && (
                                            <BudgetManager
                                                budgets={budgets}
                                                transactions={transactions}
                                                userId={user?.id}
                                                onSaveBudget={handleSaveBudget}
                                                onDeleteBudget={handleDeleteBudget}
                                                displayCurrency={displayCurrency}
                                                formatNumberInput={formatNumberInput}
                                                showToast={showToast}
                                                maxBudgets={planEntitlements.limits.budgetsMax}
                                                onBudgetLimitReached={(err) => setLimitModal({
                                                    title: 'Batas Anggaran Bulanan Tercapai',
                                                    message: err?.message || 'Tingkatkan paket untuk menambah batas anggaran.',
                                                })}
                                            />
                                        )}

                                        {/* TAB 4: FINANCIAL REPORTS */}
                                        {activeTab === 'reports' && (
                                            <div className="space-y-4">
                                                {/* Mobile / PWA Fintech Analytics View (< md) */}
                                                <MobileAnalyticsView
                                                    chartsLevel={planEntitlements.features.chartsLevel}
                                                    totalIncome={totalIncome}
                                                    totalExpense={totalExpense}
                                                    totalExpenseAmount={totalExpenseAmount}
                                                    topCategories={topCategories}
                                                    colorPalette={colorPalette}
                                                    categoryChartData={categoryChartData}
                                                    categoryChartOptions={categoryChartOptions}
                                                    chartData={chartData}
                                                    chartOptions={chartOptions}
                                                    budgets={budgets}
                                                    displayCurrency={displayCurrency}
                                                    getCategoryLabel={getCategoryLabel}
                                                    onSelectTab={setActiveTab}
                                                    onExportPdf={handleExportPdf}
                                                    onExportExcel={handleExportExcel}
                                                    onExportCsv={handleExportCsv}
                                                    isExportingPdf={isExportingPdf}
                                                />

                                                {planEntitlements.features.supportLevel !== 'none' && (
                                                    <div className="rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
                                                        <span>
                                                            <strong>Layanan {planEntitlements.features.supportLevel === 'priority' ? 'Dukungan Prioritas' : 'Dukungan Email'}:</strong>{' '}
                                                            Butuh bantuan laporan? Hubungi <a href={`mailto:${SUPPORT_EMAIL}`} className="underline font-bold">{SUPPORT_EMAIL}</a>
                                                        </span>
                                                        <span className="font-semibold text-[11px] px-2.5 py-0.5 rounded-full bg-white text-blue-700 border border-blue-200">
                                                            Paket {planEntitlements.name}
                                                        </span>
                                                    </div>
                                                )}

                                                <div className="hidden md:block">
                                                    <FinancialReportsView
                                                        transactions={filteredTransactions}
                                                        activePeriod={activePeriod}
                                                        currency={currency}
                                                        displayCurrency={displayCurrency}
                                                        lang={lang}
                                                        t={t}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {/* TAB 5: PROFILE & SECURITY */}
                                        {activeTab === 'profile' && (
                                            <ProfileSettingsView
                                                profileData={profileData}
                                                setProfileData={setProfileData}
                                                profileMessage={profileMessage}
                                                onSubmit={handleUpdateProfile}
                                                t={t}
                                                lang={lang}
                                            />
                                        )}

                                        {/* TAB 6: SUBSCRIPTION CENTER */}
                                        {activeTab === 'subscriptions' && (
                                            <AdminSubscriptionCenter
                                                user={user}
                                                isAdminUtama={isAdminUtama}
                                                allSubscriptions={allSubscriptions}
                                                allOrders={allOrders}
                                                loading={loading}
                                                onRefresh={loadInitialData}
                                                onConfirmPayment={handleConfirmPayment}
                                                onCancelOrder={handleCancelOrder}
                                                onRevokePremium={handleRevokePremium}
                                                onOpenGrantModal={handleOpenEditUserModal}
                                                onDeleteUser={handleDeleteUser}
                                                isConfirmingOrder={isConfirmingOrder}
                                            />
                                        )}
                                    </motion.div>
                                </AnimatePresence>
                            </>
                        )}
                    </div>
                </main>
            </div>

            {/* Always-mounted Receipt OCR File Input (allows synchronous mobile tap trigger from any tab) */}
            <input
                id="receipt-file-input"
                type="file"
                ref={receiptInputRef}
                onChange={handleReceiptPhotoUpload}
                accept="image/*"
                className="hidden"
                aria-label="Unggah foto nota atau struk"
            />

            {/* Mobile / PWA Bottom App Tab Bar (< md) */}
            <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

            {/* Modals */}
            <EditUserModal
                isOpen={isEditUserModalOpen}
                onClose={() => setIsEditUserModalOpen(false)}
                editUserForm={editUserForm}
                setEditUserForm={setEditUserForm}
                onSave={handleSaveEditUser}
                isSubmitting={isSubmitting}
                lang={lang}
            />

            <LimitModal
                limitModal={limitModal}
                onClose={() => setLimitModal(null)}
                lang={lang}
            />

            {/* Toast Notifications */}
            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        className={`fixed bottom-6 right-6 z-[100] px-5 py-3.5 rounded-xl shadow-2xl flex items-center gap-3 border font-medium text-sm ${
                            toast.type === 'error'
                                ? 'bg-white text-rose-600 border-rose-100 shadow-xl shadow-gray-200/50'
                                : 'bg-white text-blue-700 border-blue-100 shadow-xl shadow-gray-200/50'
                        }`}
                    >
                        <span className="relative flex h-2 w-2 shrink-0">
                            {toast.type !== 'error' && (
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                            )}
                            <span className={`relative inline-flex rounded-full h-2 w-2 ${toast.type === 'error' ? 'bg-rose-500' : 'bg-blue-500'}`} />
                        </span>
                        {toast.message}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

const CATEGORIES_MAP = {
    'makanan & minuman': true,
    'transportasi': true,
    'pendidikan': true,
    'belanja': true,
    'hiburan': true,
    'utilitas': true,
    'kesehatan': true,
    'gaji': true,
    'investasi': true,
    'lainnya': true
};

export default AdminDashboard;
