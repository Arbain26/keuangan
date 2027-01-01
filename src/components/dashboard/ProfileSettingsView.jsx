import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * User profile configuration view.
 * Conforms to HANDBOOK_CLEANCODE.md Section 4.1 (< 70 lines).
 */
export function ProfileSettingsView({
  profileData,
  setProfileData,
  profileMessage,
  onSubmit,
  t,
  lang = 'id'
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isEn = lang === 'en';
  const isError = typeof profileMessage === 'string' && (
    profileMessage.toLowerCase().includes('gagal') ||
    profileMessage.toLowerCase().includes('fail') ||
    profileMessage.toLowerCase().includes('error')
  );

  return (
    <div className="max-w-2xl mx-auto bg-white border border-gray-200 rounded-xl p-5 sm:p-8 shadow-sm shadow-gray-100">
      <h2 className="text-xl font-bold text-gray-900 mb-6 border-b border-gray-200 pb-4">
        {t ? t('profile.title') : 'Pengaturan Profil'}
      </h2>

      {profileMessage && (
        <div className={`mb-6 p-4 rounded-lg border text-sm flex items-center gap-2 ${
          isError
            ? 'border-rose-200 bg-rose-50 text-rose-700'
            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
        }`}>
          <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${isError ? 'bg-rose-500' : 'bg-emerald-500'}`} />
          <span>{profileMessage}</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        <div>
          <label htmlFor="profile-email" className="block text-sm font-medium text-gray-700 mb-2">
            {t ? t('profile.email') : 'Email Akun'}
          </label>
          <input 
            id="profile-email" 
            type="text" 
            value={profileData.email} 
            disabled 
            className="w-full bg-gray-100 border border-gray-200 text-gray-600 rounded-lg p-3 text-sm cursor-not-allowed" 
          />
          <p className="text-xs text-gray-500 mt-1">
            {isEn ? 'Email address cannot be changed.' : 'Email tidak dapat diubah.'}
          </p>
        </div>
        <div>
          <label htmlFor="profile-fullname" className="block text-sm font-medium text-gray-700 mb-2">
            {t ? t('profile.fullName') : 'Nama Lengkap'}
          </label>
          <input 
            id="profile-fullname" 
            type="text" 
            value={profileData.fullName} 
            onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })} 
            className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg p-3 text-sm focus:border-blue-500 outline-none transition" 
          />
        </div>
        <div>
          <label htmlFor="profile-newpassword" className="block text-sm font-medium text-gray-700 mb-2">
            {t ? t('profile.newPassword') : 'Password Baru'}
          </label>
          <div className="relative">
            <input 
              id="profile-newpassword" 
              type={showPassword ? 'text' : 'password'} 
              value={profileData.newPassword} 
              onChange={(e) => setProfileData({ ...profileData, newPassword: e.target.value })} 
              placeholder={isEn ? 'Leave blank to keep current password' : 'Biarkan kosong jika tidak ingin mengganti'} 
              className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg p-3 pr-11 text-sm focus:border-blue-500 outline-none transition" 
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800 p-1 rounded-md transition"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="pt-4">
          <button 
            type="submit" 
            className="px-6 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition shadow-lg shadow-blue-600/20 w-full md:w-auto"
          >
            {t ? t('profile.updateProfile') : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </div>
  );
}
