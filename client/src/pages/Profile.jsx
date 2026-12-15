import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  User, Phone, Heart, MapPin, ShieldAlert, Plus, 
  Trash2, Save, CheckCircle, AlertCircle, ChevronRight 
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const Profile = () => {
  const { user, updateProfile, api } = useAuth();

  // Profile fields state
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [bloodGroup, setBloodGroup] = useState(user?.bloodGroup || '');
  
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Address manager state
  const [addresses, setAddresses] = useState(user?.addresses || []);
  const [newAddress, setNewAddress] = useState('');
  const [addingAddress, setAddingAddress] = useState(false);

  // Emergency contact manager state
  const [contacts, setContacts] = useState(user?.emergencyContacts || []);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactRelation, setContactRelation] = useState('');
  const [addingContact, setAddingContact] = useState(false);
  const [contactErr, setContactErr] = useState('');

  // Update profile fields
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);

    const result = await updateProfile({ name, phone, bloodGroup });
    setSavingProfile(false);

    if (result.success) {
      setProfileMsg('Profile information updated successfully!');
    } else {
      setProfileErr(result.error || 'Failed to update profile.');
    }
  };

  // Add Address
  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!newAddress.trim()) return;

    setAddingAddress(true);
    try {
      const response = await api.post('/users/addresses', { address: newAddress });
      setAddresses(response.data);
      setNewAddress('');
    } catch (err) {
      console.error(err);
    } finally {
      setAddingAddress(false);
    }
  };

  // Delete Address
  const handleDeleteAddress = async (index) => {
    try {
      const response = await api.delete(`/users/addresses/${index}`);
      setAddresses(response.data);
    } catch (err) {
      console.error(err);
    }
  };

  // Add Contact
  const handleAddContact = async (e) => {
    e.preventDefault();
    setContactErr('');

    if (!contactName.trim() || !contactPhone.trim() || !contactRelation.trim()) {
      setContactErr('Please fill in all contact parameters.');
      return;
    }

    setAddingContact(true);
    try {
      const response = await api.post('/users/contacts', {
        name: contactName,
        phone: contactPhone,
        relationship: contactRelation
      });
      setContacts(response.data);
      
      // Reset form
      setContactName('');
      setContactPhone('');
      setContactRelation('');
    } catch (err) {
      console.error(err);
      setContactErr('Failed to save emergency contact.');
    } finally {
      setAddingContact(false);
    }
  };

  // Delete Contact
  const handleDeleteContact = async (contactId) => {
    try {
      const response = await api.delete(`/users/contacts/${contactId}`);
      setContacts(response.data);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Left Column: Personal details */}
        <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 text-sm font-extrabold shadow-inner">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900 leading-tight">Personal Profile</h1>
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">Account Info</p>
            </div>
          </div>

          {profileMsg && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-semibold rounded-2xl">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>{profileMsg}</span>
            </div>
          )}

          {profileErr && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-2xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{profileErr}</span>
            </div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-primary-500 focus:bg-white outline-none transition-all text-slate-800 font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Phone Number</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:border-primary-500 focus:bg-white outline-none transition-all text-slate-800 font-semibold"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Blood Group</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Heart className="w-4 h-4" />
                </div>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-2xl outline-none focus:border-primary-500 focus:bg-white transition-all"
                >
                  <option value="">Select Blood Group</option>
                  {BLOOD_GROUPS.map(bg => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-1.5 text-xs"
            >
              {savingProfile ? (
                <LoadingSpinner size="small" color="white" />
              ) : (
                <>
                  <Save className="w-4 h-4 text-white" />
                  <span>Save Profile Changes</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Center Column: Saved Addresses */}
        <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 shadow-sm shrink-0">
              <MapPin className="w-5 h-5 text-slate-500" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 leading-tight">Saved Addresses</h2>
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">Quick Delivery Points</p>
            </div>
          </div>

          {/* Add Address Form */}
          <form onSubmit={handleAddAddress} className="flex gap-2">
            <input
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="e.g. 504 Main St, Apt 2B..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-xs outline-none focus:border-primary-500 focus:bg-white transition-all text-slate-800"
            />
            <button
              type="submit"
              disabled={addingAddress || !newAddress.trim()}
              className="p-3 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl shadow-sm disabled:opacity-50 transition-all flex items-center justify-center shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          {/* Addresses list */}
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {addresses.length === 0 ? (
              <div className="p-6 bg-slate-50 border border-slate-150 rounded-3xl text-center text-slate-400 font-semibold text-xs">
                No saved addresses. Add one above.
              </div>
            ) : (
              addresses.map((addr, idx) => (
                <div key={idx} className="flex justify-between items-center p-3 border border-slate-100 bg-slate-50/50 rounded-2xl group hover:border-slate-200 transition-colors">
                  <div className="flex items-start gap-2 text-xs font-semibold text-slate-700 leading-normal">
                    <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <span className="truncate max-w-[200px]">{addr}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteAddress(idx)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Emergency Contacts */}
        <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shadow-sm shrink-0 border border-rose-100">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 leading-tight">Emergency Contacts</h2>
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">Immediate Triage</p>
            </div>
          </div>

          {contactErr && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold rounded-2xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{contactErr}</span>
            </div>
          )}

          {/* Add Contact Form */}
          <form onSubmit={handleAddContact} className="space-y-3 bg-slate-50/50 p-4 rounded-3xl border border-slate-100">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Contact Name"
                className="bg-white border border-slate-200 rounded-2xl px-3 py-2 text-xs outline-none focus:border-primary-500 transition-all text-slate-800"
              />
              <input
                type="text"
                value={contactRelation}
                onChange={(e) => setContactRelation(e.target.value)}
                placeholder="Relationship (e.g. Spouse)"
                className="bg-white border border-slate-200 rounded-2xl px-3 py-2 text-xs outline-none focus:border-primary-500 transition-all text-slate-800"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Phone Number"
                className="flex-1 bg-white border border-slate-200 rounded-2xl px-3 py-2 text-xs outline-none focus:border-primary-500 transition-all text-slate-800 font-semibold"
              />
              <button
                type="submit"
                disabled={addingContact}
                className="px-3.5 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl shadow-sm transition-all flex items-center justify-center shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Contacts List */}
          <div className="space-y-3.5 max-h-56 overflow-y-auto pr-1">
            {contacts.length === 0 ? (
              <div className="p-6 bg-slate-50 border border-slate-150 rounded-3xl text-center text-slate-400 font-semibold text-xs">
                No emergency contacts. Register one above.
              </div>
            ) : (
              contacts.map((c) => (
                <div key={c._id || c.id} className="p-3.5 border border-slate-100 bg-slate-50 rounded-2xl flex justify-between items-center group">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 leading-snug">
                      {c.name} 
                      <span className="text-[10px] text-slate-400 font-bold ml-1.5 bg-white border border-slate-200 px-1.5 py-0.5 rounded uppercase">
                        {c.relationship}
                      </span>
                    </h4>
                    <span className="text-[10px] text-slate-500 font-bold block mt-1">{c.phone}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteContact(c._id || c.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Profile;
