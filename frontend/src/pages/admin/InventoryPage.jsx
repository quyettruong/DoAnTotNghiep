import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { Search, Plus, AlertTriangle, Pill, X, Save, RefreshCw, Calendar, CheckCircle2, ShieldAlert, Sparkles, SlidersHorizontal, Ban } from 'lucide-react';
import { toast } from 'react-hot-toast';
import dayjs from 'dayjs';

const DOSAGE_LABELS = {
  TABLET: 'Viên nén',
  CAPSULE: 'Viên nang',
  SYRUP: 'Siro',
  INJECTION: 'Ống tiêm',
  AMPOULE: 'Ống',
  SOLUTION: 'Dung dịch',
  CREAM: 'Kem bôi',
  OINTMENT: 'Thuốc mỡ',
  DROPS: 'Nhỏ giọt',
  INHALER: 'Xịt hít',
  BOTTLE: 'Chai',
  POWDER: 'Gói bột',
};

const formatDosageForm = (form) => {
  if (!form) return 'Viên nén';
  return DOSAGE_LABELS[String(form).toUpperCase()] || form;
};

const InventoryPage = () => {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('ALL'); // ALL, LOW_STOCK, EXPIRING, EXPIRED
  const [sortBy, setSortBy] = useState('DEFAULT'); // DEFAULT, LOWEST_STOCK, SOONEST_EXPIRY, HIGHEST_VALUE
  const [searchTerm, setSearchTerm] = useState('');
  
  // Stats
  const [stats, setStats] = useState({
    outOfStockCount: 0,
    lowStockCount: 0,
    expiringCount: 0,
    expiredCount: 0,
    totalItems: 0,
    totalValue: 0
  });

  // Add Stock Modal State
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    medicationId: '',
    lotNumber: '',
    expiryDate: '',
    quantity: '',
    costPrice: '',
    sellingPrice: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [medications, setMedications] = useState([]);

  // Quick Adjust Lot Modal State
  const [editingLot, setEditingLot] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ quantity: '', sellingPrice: '', expiryDate: '' });
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    fetchInventory();
    fetchMedications();
  }, []);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/pharmacy/inventory');
      const data = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      setInventory(data);
      
      // Calculate stats accurately (separating expired vs expiring soon vs out-of-stock)
      let out = 0, low = 0, expSoon = 0, expired = 0, totalVal = 0;
      data.forEach(item => {
        const qty = item.stockQuantity ?? item.quantity ?? 0;
        const reorder = item.reorderLevel ?? 50;
        const price = item.sellingPrice ?? 0;
        const daysToExpiry = item.expiryDate ? dayjs(item.expiryDate).startOf('day').diff(dayjs().startOf('day'), 'day') : 999;
        const isExpired = item.isExpired || daysToExpiry < 0;
        const isExpSoon = !isExpired && (item.isExpiringSoon || (daysToExpiry >= 0 && daysToExpiry <= 30));

        if (qty <= 0) {
          out++;
          low++;
        } else if (item.isLowStock || qty <= reorder) {
          low++;
        }
        if (isExpired) expired++;
        else if (isExpSoon) expSoon++;
        
        if (!isExpired) totalVal += (qty * price);
      });
      
      setStats({
        outOfStockCount: out,
        lowStockCount: low,
        expiringCount: expSoon,
        expiredCount: expired,
        totalItems: data.length,
        totalValue: totalVal
      });
      
    } catch (error) {
      console.error('Lỗi khi tải kho thuốc:', error);
      toast.error('Lỗi khi tải dữ liệu kho thuốc');
    } finally {
      setLoading(false);
    }
  };

  const fetchMedications = async () => {
    try {
      const res = await api.get('/api/catalog/medications');
      const data = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      setMedications(data);
    } catch (error) {
      console.error('Lỗi tải danh mục thuốc:', error);
    }
  };

  const handleOpenAddForMed = (item = null) => {
    const defaultExpiry = dayjs().add(1, 'year').format('YYYY-MM-DD');
    setFormData({
      medicationId: item?.medicationId ? String(item.medicationId) : '',
      lotNumber: item ? `LOT-${dayjs().format('YYMMDD')}-${Math.floor(10 + Math.random() * 89)}` : '',
      expiryDate: defaultExpiry,
      quantity: '100',
      costPrice: item?.costPrice ? String(item.costPrice) : '',
      sellingPrice: item?.sellingPrice ? String(item.sellingPrice) : ''
    });
    setShowModal(true);
  };

  const handleOpenAdjust = (item) => {
    setEditingLot(item);
    setAdjustForm({
      quantity: String(item.stockQuantity ?? 0),
      sellingPrice: String(item.sellingPrice ?? 0),
      expiryDate: item.expiryDate ? dayjs(item.expiryDate).format('YYYY-MM-DD') : ''
    });
  };

  const handleSubmitAdjust = async (e) => {
    e.preventDefault();
    if (!editingLot) return;
    try {
      setAdjusting(true);
      await api.put(`/api/pharmacy/inventory/${editingLot.id}`, null, {
        params: {
          quantity: parseInt(adjustForm.quantity, 10),
          sellingPrice: parseFloat(adjustForm.sellingPrice || 0),
          ...(adjustForm.expiryDate ? { expiryDate: adjustForm.expiryDate } : {})
        }
      });
      toast.success(`Đã cập nhật tồn kho lô ${editingLot.lotNumber}!`);
      setEditingLot(null);
      await Promise.all([fetchInventory(), fetchMedications()]);
    } catch (error) {
      toast.error(error?.message || error?.response?.data?.message || 'Lỗi khi điều chỉnh lô thuốc');
    } finally {
      setAdjusting(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmitStock = async (e) => {
    if (e) e.preventDefault();
    if (!formData.medicationId || !formData.lotNumber || !formData.expiryDate || !formData.quantity) {
      toast.error('Vui lòng điền đầy đủ các thông tin bắt buộc');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/api/pharmacy/inventory', null, {
        params: {
          medicationId: formData.medicationId,
          lotNumber: formData.lotNumber,
          expiryDate: formData.expiryDate,
          quantity: parseInt(formData.quantity, 10),
          costPrice: parseFloat(formData.costPrice || 0),
          sellingPrice: parseFloat(formData.sellingPrice || 0)
        }
      });
      toast.success('Nhập kho thuốc thành công!');
      setShowModal(false);
      setFormData({ medicationId: '', lotNumber: '', expiryDate: '', quantity: '', costPrice: '', sellingPrice: '' });
      await Promise.all([fetchInventory(), fetchMedications()]);
    } catch (error) {
      toast.error(error?.message || error?.response?.data?.message || 'Có lỗi xảy ra khi nhập kho');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredInventory = inventory
    .filter(item => {
      const name = (item.medicationName || item.name || '').toLowerCase();
      const generic = (item.genericName || item.activeIngredient || '').toLowerCase();
      const lot = (item.lotNumber || '').toLowerCase();
      const search = searchTerm.toLowerCase();

      const matchesSearch = name.includes(search) || generic.includes(search) || lot.includes(search);
      if (!matchesSearch) return false;
      
      const qty = item.stockQuantity ?? item.quantity ?? 0;
      const reorder = item.reorderLevel ?? 50;
      const daysToExpiry = item.expiryDate ? dayjs(item.expiryDate).startOf('day').diff(dayjs().startOf('day'), 'day') : 999;
      const isExpired = item.isExpired || daysToExpiry < 0;
      const isExpSoon = !isExpired && (item.isExpiringSoon || (daysToExpiry >= 0 && daysToExpiry <= 30));

      if (tab === 'LOW_STOCK') return qty <= 0 || item.isLowStock || qty <= reorder;
      if (tab === 'EXPIRING') return isExpSoon;
      if (tab === 'EXPIRED') return isExpired;
      
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'LOWEST_STOCK') return (a.stockQuantity ?? 0) - (b.stockQuantity ?? 0);
      if (sortBy === 'SOONEST_EXPIRY') {
        const da = a.expiryDate ? dayjs(a.expiryDate).valueOf() : Number.MAX_SAFE_INTEGER;
        const db = b.expiryDate ? dayjs(b.expiryDate).valueOf() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === 'HIGHEST_VALUE') {
        return ((b.stockQuantity ?? 0) * (b.sellingPrice ?? 0)) - ((a.stockQuantity ?? 0) * (a.sellingPrice ?? 0));
      }
      return 0;
    });

  const renderStatusBadges = (item) => {
    const qty = item.stockQuantity ?? item.quantity ?? 0;
    const reorder = item.reorderLevel ?? 50;
    const daysToExpiry = item.expiryDate ? dayjs(item.expiryDate).startOf('day').diff(dayjs().startOf('day'), 'day') : 999;
    const isExpired = item.isExpired || daysToExpiry < 0;
    const isExpSoon = !isExpired && (item.isExpiringSoon || (daysToExpiry >= 0 && daysToExpiry <= 30));
    const badges = [];

    if (isExpired) {
      badges.push(
        <span key="expired" className="inline-flex items-center gap-1 bg-rose-600 text-white px-2.5 py-0.5 rounded-full text-[11px] font-black">
          <Ban className="w-3 h-3" /> ĐÃ HẾT HẠN
        </span>
      );
    } else if (isExpSoon) {
      badges.push(
        <span key="expsoon" className="inline-block bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-amber-200">
          SẮP HẾT HẠN
        </span>
      );
    }

    if (qty <= 0) {
      badges.push(
        <span key="out" className="inline-block bg-rose-100 text-rose-700 px-2.5 py-0.5 rounded-full text-[11px] font-black border border-rose-200">
          HẾT HÀNG
        </span>
      );
    } else if (item.isLowStock || qty <= reorder) {
      badges.push(
        <span key="low" className="inline-block bg-yellow-100 text-yellow-800 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-yellow-200">
          SẮP HẾT
        </span>
      );
    }

    if (badges.length === 0) {
      badges.push(
        <span key="ok" className="inline-block bg-emerald-100 text-emerald-700 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-emerald-200">
          CÒN HÀNG
        </span>
      );
    }

    return <div className="flex flex-wrap items-center justify-center gap-1">{badges}</div>;
  };

  const formatCurrency = (amount) => (amount || 0).toLocaleString('vi-VN') + ' đ';

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center space-x-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-teal-300 text-xs font-semibold mb-3 border border-white/10">
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              <span>Phân Hệ Quản Lý Dược Bệnh Viện (GPP)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight">
              Kho Dược Phẩm & Tồn Kho Thuốc
            </h1>
            <p className="text-slate-300 text-sm mt-1">
              Kiểm soát nhập xuất tồn, hạn dùng và cảnh báo lượng tồn tối thiểu
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button 
              onClick={() => handleOpenAddForMed(null)}
              className="px-5 py-3 bg-teal-600 hover:bg-teal-500 text-white rounded-2xl font-bold text-sm shadow-lg shadow-teal-600/30 transition-all flex items-center space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span>Nhập Lô Mới</span>
            </button>
            <button
              onClick={fetchInventory}
              className="px-4 py-3 bg-white/10 hover:bg-white/20 border border-white/15 text-white rounded-2xl font-semibold text-sm transition-all flex items-center space-x-2 backdrop-blur-md"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Alert Banners */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {stats.lowStockCount > 0 && (
          <div 
            onClick={() => setTab('LOW_STOCK')}
            className="bg-rose-50/70 border border-rose-200 rounded-3xl p-5 flex items-start cursor-pointer hover:bg-rose-50 transition-all group"
          >
            <div className="p-3 bg-rose-100 text-rose-600 rounded-2xl mr-4 group-hover:scale-105 transition-transform flex-shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-rose-900 font-black text-sm">Cảnh Báo Tồn Kho Dưới Ngưỡng</h4>
              <p className="text-rose-600 text-xs mt-1">
                Có <strong className="font-black text-rose-800">{stats.lowStockCount}</strong> mặt hàng thuốc sắp hết hoặc đã hết hàng. Bấm để xem danh sách.
              </p>
            </div>
          </div>
        )}
        
        {stats.expiringCount > 0 && (
          <div 
            onClick={() => setTab('EXPIRING')}
            className="bg-amber-50/70 border border-amber-200 rounded-3xl p-5 flex items-start cursor-pointer hover:bg-amber-50 transition-all group"
          >
            <div className="p-3 bg-amber-100 text-amber-600 rounded-2xl mr-4 group-hover:scale-105 transition-transform flex-shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-amber-900 font-black text-sm">Cảnh Báo Hạn Sử Dụng (Dưới 30 ngày)</h4>
              <p className="text-amber-700 text-xs mt-1">
                Có <strong className="font-black text-amber-800">{stats.expiringCount}</strong> lô thuốc sắp hết hạn sử dụng. Cần ưu tiên xuất trước.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex items-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mr-4">
            <Pill className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tổng Mặt Hàng</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5">{stats.totalItems}</h3>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex items-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mr-4">
            <Save className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tổng Giá Trị Kho</p>
            <h3 className="text-2xl font-black text-teal-700 mt-0.5">{formatCurrency(stats.totalValue)}</h3>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex items-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mr-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Cần Tái Đặt Hàng</p>
            <h3 className="text-2xl font-black text-amber-600 mt-0.5">{stats.lowStockCount}</h3>
          </div>
        </div>
      </div>

      {/* Inventory Table Container */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Table Filters Header */}
        <div className="border-b border-slate-100 p-6 flex flex-wrap gap-4 justify-between items-center">
          <div className="flex flex-wrap gap-2">
            <button 
              onClick={() => setTab('ALL')} 
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                tab === 'ALL' ? 'bg-teal-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả ({inventory.length})
            </button>
            <button 
              onClick={() => setTab('LOW_STOCK')} 
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                tab === 'LOW_STOCK' ? 'bg-rose-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Sắp hết / Hết hàng ({stats.lowStockCount})
            </button>
            <button 
              onClick={() => setTab('EXPIRING')} 
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                tab === 'EXPIRING' ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Sắp hết hạn ({stats.expiringCount})
            </button>
            <button 
              onClick={() => setTab('EXPIRED')} 
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                tab === 'EXPIRED' ? 'bg-rose-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Đã hết hạn ({stats.expiredCount})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-slate-700 bg-white focus:ring-2 focus:ring-teal-500"
            >
              <option value="DEFAULT">Sắp xếp: Mặc định</option>
              <option value="LOWEST_STOCK">Tồn ít nhất trước</option>
              <option value="SOONEST_EXPIRY">Cận hạn nhất trước</option>
              <option value="HIGHEST_VALUE">Giá trị cao nhất</option>
            </select>
            <div className="relative min-w-[240px]">
              <input 
                type="text" 
                placeholder="Tìm tên thuốc, hoạt chất, số lô..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
              <Search className="absolute left-3.5 top-3 text-slate-400 w-4 h-4" />
            </div>
          </div>
        </div>
        
        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 text-slate-500 uppercase font-black text-[11px] tracking-wider border-b border-slate-100">
              <tr>
                <th className="py-4 px-6">Tên thuốc</th>
                <th className="py-4 px-4">Dạng / Hoạt chất</th>
                <th className="py-4 px-4">Số lô / Hạn SD</th>
                <th className="py-4 px-4 text-center">Tồn kho / Ngưỡng</th>
                <th className="py-4 px-4 text-right">Giá bán</th>
                <th className="py-4 px-4 text-center">Trạng thái</th>
                <th className="py-4 px-6 text-right">Thao tác nhanh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600" />
                    Đang đồng bộ dữ liệu kho thuốc...
                  </td>
                </tr>
              ) : filteredInventory.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    Không tìm thấy dữ liệu thuốc phù hợp
                  </td>
                </tr>
              ) : (
                filteredInventory.map((item) => {
                  const qty = item.stockQuantity ?? item.quantity ?? 0;
                  const reorder = item.reorderLevel ?? 50;
                  const isLow = qty <= 0 || item.isLowStock || qty <= reorder;
                  const daysToExpiry = item.expiryDate ? dayjs(item.expiryDate).startOf('day').diff(dayjs().startOf('day'), 'day') : 999;
                  const isExpired = item.isExpired || daysToExpiry < 0;
                  const isExpiring = !isExpired && (item.isExpiringSoon || (daysToExpiry <= 30 && daysToExpiry >= 0));

                  return (
                    <tr key={item.id} className={`hover:bg-slate-50/70 transition-colors ${isExpired ? 'bg-rose-50/30' : ''}`}>
                      <td className="py-4 px-6 font-bold text-slate-900">
                        {item.medicationName || item.name || 'Không rõ tên'}
                        {item.strength && <span className="ml-1 text-xs text-slate-400 font-normal">({item.strength})</span>}
                      </td>
                      <td className="py-4 px-4">
                        <div className="text-slate-800 font-medium">{formatDosageForm(item.dosageForm)}</div>
                        <div className="text-slate-400 text-xs">{item.genericName || item.activeIngredient || '---'}</div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-mono text-xs font-semibold text-slate-700">{item.lotNumber || 'Lô N/A'}</div>
                        <div className={`text-xs font-bold mt-0.5 ${isExpired ? 'text-rose-600' : isExpiring ? 'text-amber-600' : 'text-slate-500'}`}>
                          {item.expiryDate ? dayjs(item.expiryDate).format('DD/MM/YYYY') : '---'}
                          {isExpired && <span className="ml-1 text-[10px]">(Quá hạn {Math.abs(daysToExpiry)} ngày)</span>}
                          {isExpiring && <span className="ml-1 text-[10px]">(Còn {daysToExpiry} ngày)</span>}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className={`font-black text-base ${isLow ? 'text-rose-600' : 'text-slate-900'}`}>
                          {qty}
                        </span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-slate-400 text-xs">{reorder}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-teal-700 whitespace-nowrap">
                        {formatCurrency(item.sellingPrice)}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {renderStatusBadges(item)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenAdjust(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors whitespace-nowrap"
                            title="Điều chỉnh số lượng tồn, giá bán hoặc hạn dùng"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenAddForMed(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 text-xs font-bold transition-colors whitespace-nowrap"
                            title="Nhập thêm lô mới cho thuốc này"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Nhập lô</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Stock Modal */}
      {showModal && (
        <div className="fixed inset-0 !mt-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50">
              <div>
                <h2 className="text-lg font-black text-slate-900">Nhập Kho Dược Phẩm</h2>
                <p className="text-xs text-slate-500 mt-0.5">Nhập lô thuốc mới vào hệ thống quản lý</p>
              </div>
              <button 
                onClick={() => setShowModal(false)} 
                className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmitStock} className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Dược phẩm / Thuốc *</label>
                <select 
                  name="medicationId" 
                  value={formData.medicationId} 
                  onChange={handleInputChange} 
                  required
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-teal-500 font-medium"
                >
                  <option value="">-- Chọn thuốc từ danh mục --</option>
                  {medications.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.strength ? `(${m.strength})` : ''} — Tồn khả dụng: {m.availableStock ?? 0} {m.unit || 'đv'}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Số Lô (Lot Number) *</label>
                  <input 
                    type="text" 
                    name="lotNumber" 
                    placeholder="VD: LOT-2026A"
                    value={formData.lotNumber} 
                    onChange={handleInputChange} 
                    required
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-teal-500" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Hạn Sử Dụng *</label>
                  <input 
                    type="date" 
                    name="expiryDate" 
                    value={formData.expiryDate} 
                    onChange={handleInputChange} 
                    required
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-teal-500" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Số Lượng Nhập *</label>
                <input 
                  type="number" 
                  name="quantity" 
                  placeholder="VD: 500"
                  min="1"
                  value={formData.quantity} 
                  onChange={handleInputChange} 
                  required
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-teal-500" 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Giá Nhập (VNĐ)</label>
                  <input 
                    type="number" 
                    name="costPrice" 
                    placeholder="VD: 25000"
                    value={formData.costPrice} 
                    onChange={handleInputChange} 
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-teal-500" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Giá Bán Niêm Yết (VNĐ)</label>
                  <input 
                    type="number" 
                    name="sellingPrice" 
                    placeholder="VD: 35000"
                    value={formData.sellingPrice} 
                    onChange={handleInputChange} 
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-teal-500" 
                  />
                </div>
              </div>

              <div className="p-4 border-t border-slate-100 flex justify-end space-x-3 bg-slate-50 -mx-6 -mb-6 mt-6 rounded-b-3xl">
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)} 
                  className="px-5 py-2.5 border border-slate-200 rounded-xl text-slate-600 font-semibold text-sm hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button 
                  type="submit" 
                  disabled={submitting}
                  className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-sm shadow-sm flex items-center space-x-2"
                >
                  {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Đang lưu...' : 'Lưu Vào Kho'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Adjust Existing Lot Modal */}
      {editingLot && (
        <div className="fixed inset-0 !mt-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-slate-100 bg-slate-50">
              <div>
                <h2 className="text-base font-black text-slate-900">Điều Chỉnh Lô {editingLot.lotNumber}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{editingLot.medicationName}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLot(null)}
                className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitAdjust} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Số lượng tồn kho (nhập 0 nếu hết hàng)</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={adjustForm.quantity}
                  onChange={e => setAdjustForm(prev => ({ ...prev, quantity: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-sm font-bold focus:ring-2 focus:ring-teal-500"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[0, 50, 100, 200].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAdjustForm(prev => ({ ...prev, quantity: String(val) }))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-xs font-bold text-slate-600 transition-colors"
                    >
                      {val === 0 ? 'Đặt 0 (Hết hàng)' : `Đặt ${val}`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Giá bán (VNĐ)</label>
                  <input
                    type="number"
                    min="0"
                    value={adjustForm.sellingPrice}
                    onChange={e => setAdjustForm(prev => ({ ...prev, sellingPrice: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Hạn sử dụng</label>
                  <input
                    type="date"
                    value={adjustForm.expiryDate}
                    onChange={e => setAdjustForm(prev => ({ ...prev, expiryDate: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLot(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={adjusting}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
                >
                  {adjusting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Lưu thay đổi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryPage;
