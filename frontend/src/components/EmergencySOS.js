import React, { useState, useEffect } from 'react';
import { Phone, UserPlus, Users, AlertTriangle, MapPin, Clock, Trash2 } from 'lucide-react';

function EmergencySOS({ addNotification }) {
  const [currentLocation, setCurrentLocation] = useState(null);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [sosHistory, setSOSHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showAddContact, setShowAddContact] = useState(false);
  
  // New contact form
  const [newContact, setNewContact] = useState({
    name: '',
    phone: '',
    relationship: '',
    isPrimary: false
  });

  // Get current location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.error('Location error:', error);
        }
      );
    }
  }, []);

  // Load emergency contacts
  useEffect(() => {
    loadEmergencyContacts();
    loadSOSHistory();
  }, []);

  const loadEmergencyContacts = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('http://localhost:5000/api/emergency-contacts?userId=default_user');
      const data = await response.json();

      if (data.success) {
        setEmergencyContacts(data.contacts);
      }
    } catch (error) {
      console.error('Error loading contacts:', error);
      addNotification('Failed to load emergency contacts', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const loadSOSHistory = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/emergency-sos/history?userId=default_user');
      const data = await response.json();

      if (data.success) {
        setSOSHistory(data.alerts);
      }
    } catch (error) {
      console.error('Error loading SOS history:', error);
    }
  };

  const addEmergencyContact = async (e) => {
    e.preventDefault();

    if (!newContact.name || !newContact.phone) {
      addNotification('Please fill in all required fields', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('http://localhost:5000/api/emergency-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newContact,
          userId: 'default_user'
        }),
      });

      const data = await response.json();

      if (data.success) {
        addNotification(`✅ ${newContact.name} added as emergency contact`, 'success');
        setNewContact({ name: '', phone: '', relationship: '', isPrimary: false });
        setShowAddContact(false);
        await loadEmergencyContacts();
      } else {
        addNotification('Failed to add emergency contact', 'error');
      }
    } catch (error) {
      console.error('Error adding contact:', error);
      addNotification('Failed to add emergency contact', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const deleteEmergencyContact = async (id) => {
    setIsLoading(true);
    try {
      const response = await fetch(`http://localhost:5000/api/emergency-contacts/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.success) {
        addNotification('✅ Contact removed', 'success');
        await loadEmergencyContacts();
      } else {
        addNotification('Failed to remove contact', 'error');
      }
    } catch (error) {
      console.error('Error deleting contact:', error);
      addNotification('Failed to remove contact', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const sendSOSAlert = async () => {
    if (emergencyContacts.length === 0) {
      addNotification('⚠️ Please add emergency contacts first', 'warning');
      return;
    }

    if (!currentLocation) {
      addNotification('⚠️ Location not available. Trying to get location...', 'warning');
      // Try to get location again
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const loc = {
              lat: position.coords.latitude,
              lng: position.coords.longitude,
            };
            setCurrentLocation(loc);
            await sendSOSWithLocation(loc);
          },
          (error) => {
            console.error('Location error:', error);
            sendSOSWithLocation(null);
          }
        );
      } else {
        await sendSOSWithLocation(null);
      }
      return;
    }

    await sendSOSWithLocation(currentLocation);
  };

  const sendSOSWithLocation = async (location) => {
    setIsSending(true);
    addNotification('🚨 Sending SOS alert with your current location...', 'warning');

    try {
      const response = await fetch('http://localhost:5000/api/emergency-sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location: location,
          userId: 'default_user',
          // Backend will create the message with full location details
        }),
      });

      const data = await response.json();

      if (data.success) {
        addNotification(`✅ SOS alert with location sent to ${data.contactsNotified} contact(s)`, 'success');
        await loadSOSHistory();
        
        // Speak confirmation with location info
        if (window.speechSynthesis) {
          const locationText = location 
            ? `Emergency alert with your current location sent successfully to ${data.contactsNotified} contacts. Your location has been shared. Help is on the way.`
            : `Emergency alert sent successfully to ${data.contactsNotified} contacts. Help is on the way.`;
          
          const utterance = new SpeechSynthesisUtterance(locationText);
          window.speechSynthesis.speak(utterance);
        }

        // Show success details
        if (location) {
          addNotification(`📍 Location shared: ${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`, 'info');
        }
      } else {
        addNotification(data.error || '❌ Failed to send SOS alert', 'error');
      }
    } catch (error) {
      console.error('SOS error:', error);
      addNotification('❌ Failed to send SOS alert', 'error');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-gradient-to-br from-red-900 via-red-800 to-red-900 bg-opacity-50 backdrop-blur-lg rounded-2xl p-6 border-2 border-red-500 shadow-2xl">
        <h2 className="text-2xl font-bold text-white mb-4 flex items-center">
          <AlertTriangle className="w-6 h-6 mr-2 text-red-400 animate-pulse" />
          Emergency SOS System
        </h2>
        <p className="text-gray-300 mb-6">
          Instantly alert your emergency contacts with your current location in case of danger or emergency.
        </p>

        {/* Current Location */}
        {currentLocation && (
          <div className="mb-6 p-4 bg-slate-900 bg-opacity-50 rounded-lg border border-red-400">
            <div className="flex items-start space-x-3">
              <MapPin className="w-5 h-5 text-red-400 mt-1 animate-pulse" />
              <div className="flex-1">
                <p className="text-white font-semibold mb-2">📍 Your Current Location (Will be shared in SOS)</p>
                <div className="bg-slate-800 rounded p-3 space-y-1">
                  <p className="text-sm text-gray-300">
                    <span className="text-gray-400">Latitude:</span> <span className="font-mono">{currentLocation.lat.toFixed(6)}</span>
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="text-gray-400">Longitude:</span> <span className="font-mono">{currentLocation.lng.toFixed(6)}</span>
                  </p>
                  <a
                    href={`https://www.google.com/maps?q=${currentLocation.lat},${currentLocation.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 text-blue-400 hover:text-blue-300 text-sm mt-2"
                  >
                    <span>🗺️ View on Google Maps</span>
                  </a>
                </div>
                <p className="text-xs text-green-400 mt-2">
                  ✓ This exact location with Google Maps link will be sent to your emergency contacts
                </p>
              </div>
            </div>
          </div>
        )}

        {!currentLocation && (
          <div className="mb-6 p-4 bg-yellow-900 bg-opacity-30 rounded-lg border border-yellow-400">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 text-yellow-400 mt-1" />
              <div>
                <p className="text-white font-semibold mb-1">⚠️ Location Not Available</p>
                <p className="text-sm text-gray-300">
                  Please enable location services to share your position in emergency alerts.
                  SOS can still be sent without location.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SOS Button */}
        <button
          onClick={sendSOSAlert}
          disabled={isSending || emergencyContacts.length === 0}
          className="w-full py-6 bg-red-600 hover:bg-red-700 text-white font-bold text-xl rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-3 shadow-2xl hover:shadow-red-500/50"
        >
          <Phone className="w-8 h-8 animate-pulse" />
          <span>{isSending ? 'SENDING SOS...' : 'SEND EMERGENCY SOS'}</span>
        </button>

        {emergencyContacts.length === 0 && (
          <p className="text-center text-yellow-400 text-sm mt-3">
            ⚠️ Add emergency contacts below to enable SOS alerts
          </p>
        )}
      </div>

      {/* Emergency Contacts Section */}
      <div className="bg-slate-800 bg-opacity-50 backdrop-blur-lg rounded-2xl p-6 border border-purple-500">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-white flex items-center">
            <Users className="w-5 h-5 mr-2 text-purple-400" />
            Emergency Contacts ({emergencyContacts.length})
          </h3>
          <button
            onClick={() => setShowAddContact(!showAddContact)}
            className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition"
          >
            <UserPlus className="w-4 h-4" />
            <span>{showAddContact ? 'Cancel' : 'Add Contact'}</span>
          </button>
        </div>

        {/* Add Contact Form */}
        {showAddContact && (
          <form onSubmit={addEmergencyContact} className="mb-6 p-4 bg-purple-900 bg-opacity-30 rounded-lg border border-purple-400">
            <h4 className="text-white font-semibold mb-3">Add New Emergency Contact</h4>
            <div className="space-y-3">
              <input
                type="text"
                value={newContact.name}
                onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                placeholder="Contact Name *"
                className="w-full px-4 py-2 bg-slate-700 text-white rounded-lg border border-purple-400 focus:outline-none focus:border-purple-300"
                required
              />
              <input
                type="tel"
                value={newContact.phone}
                onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                placeholder="Phone Number (with country code, e.g., +1234567890) *"
                className="w-full px-4 py-2 bg-slate-700 text-white rounded-lg border border-purple-400 focus:outline-none focus:border-purple-300"
                required
              />
              <input
                type="text"
                value={newContact.relationship}
                onChange={(e) => setNewContact({ ...newContact, relationship: e.target.value })}
                placeholder="Relationship (e.g., Family, Friend)"
                className="w-full px-4 py-2 bg-slate-700 text-white rounded-lg border border-purple-400 focus:outline-none focus:border-purple-300"
              />
              <label className="flex items-center space-x-2 text-white">
                <input
                  type="checkbox"
                  checked={newContact.isPrimary}
                  onChange={(e) => setNewContact({ ...newContact, isPrimary: e.target.checked })}
                  className="w-4 h-4"
                />
                <span>Set as primary contact</span>
              </label>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition disabled:opacity-50"
              >
                {isLoading ? 'Adding...' : 'Add Contact'}
              </button>
            </div>
          </form>
        )}

        {/* Contacts List */}
        {emergencyContacts.length === 0 ? (
          <div className="text-center py-8 bg-slate-700 bg-opacity-30 rounded-lg">
            <Users className="w-12 h-12 text-gray-600 mx-auto mb-3" />
            <p className="text-gray-400">No emergency contacts added yet</p>
            <p className="text-sm text-gray-500 mt-2">Add your first emergency contact to enable SOS alerts</p>
          </div>
        ) : (
          <div className="space-y-3">
            {emergencyContacts.map((contact) => (
              <div
                key={contact.id}
                className={`bg-slate-700 bg-opacity-50 rounded-lg p-4 border ${
                  contact.isPrimary ? 'border-green-400' : 'border-purple-400'
                } flex justify-between items-center`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 ${
                    contact.isPrimary ? 'bg-green-600' : 'bg-purple-600'
                  } rounded-full flex items-center justify-center`}>
                    <Phone className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <p className="text-white font-semibold">{contact.name}</p>
                      {contact.isPrimary && (
                        <span className="px-2 py-0.5 bg-green-600 text-white text-xs rounded-full">
                          Primary
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-400">{contact.phone}</p>
                    {contact.relationship && (
                      <p className="text-xs text-gray-500">{contact.relationship}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => deleteEmergencyContact(contact.id)}
                  disabled={isLoading}
                  className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm rounded transition disabled:opacity-50 flex items-center space-x-1"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SOS History */}
      {sosHistory.length > 0 && (
        <div className="bg-slate-800 bg-opacity-50 backdrop-blur-lg rounded-2xl p-6 border border-purple-500">
          <h3 className="text-xl font-bold text-white mb-4 flex items-center">
            <Clock className="w-5 h-5 mr-2 text-purple-400" />
            Recent SOS Alerts
          </h3>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {sosHistory.map((alert, idx) => (
              <div
                key={`alert-${alert.id}-${idx}`}
                className="bg-slate-700 bg-opacity-50 rounded-lg p-4 border border-red-400"
              >
                <div className="flex justify-between items-start mb-2">
                  <span className={`px-2 py-1 text-xs rounded-full ${
                    alert.status === 'sent' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
                  }`}>
                    {alert.status.toUpperCase()}
                  </span>
                  <span className="text-sm text-gray-400">
                    {new Date(alert.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="text-white text-sm mb-1">
                  Contacts Notified: {alert.contactsNotified}
                </p>
                {alert.location && (
                  <p className="text-xs text-gray-400">
                    Location: {alert.location.lat.toFixed(4)}, {alert.location.lng.toFixed(4)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Safety Tips */}
      <div className="bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 bg-opacity-50 backdrop-blur-lg rounded-2xl p-6 border border-blue-500">
        <h3 className="text-lg font-bold text-white mb-3 flex items-center">
          <AlertTriangle className="w-5 h-5 mr-2 text-blue-400" />
          Safety Tips & SMS Preview
        </h3>
        
        <div className="mb-4">
          <h4 className="text-white font-semibold mb-2">📱 Emergency SMS Will Include:</h4>
          <ul className="space-y-2 text-gray-300 text-sm">
            <li>✓ Emergency alert notification</li>
            <li>✓ Your exact GPS coordinates (latitude, longitude)</li>
            <li>✓ Readable address (if available)</li>
            <li>✓ Direct Google Maps link to your location</li>
            <li>✓ Timestamp of the alert</li>
            <li>✓ Instructions for emergency contacts</li>
          </ul>
        </div>

        <div className="mb-4 p-3 bg-slate-800 rounded-lg border border-blue-400">
          <p className="text-xs text-gray-400 mb-2">Example SMS Preview:</p>
          <div className="text-xs text-gray-300 font-mono whitespace-pre-line">
{`🚨 EMERGENCY ALERT - Aadhithya needs IMMEDIATE HELP!

⚠️ USER REQUIRES IMMEDIATE ASSISTANCE ⚠️

📍 CURRENT LOCATION:
[Full Address]
Exact coordinates: XX.XXXXXX, YY.YYYYYY
View on map: [Google Maps Link]

⏰ Time: [Current Time]

🆘 Please respond immediately!`}
          </div>
        </div>

        <h4 className="text-white font-semibold mb-2">🛡️ Safety Tips:</h4>
        <ul className="space-y-2 text-gray-300 text-sm">
          <li>• Add at least 2-3 trusted contacts for emergencies</li>
          <li>• Make sure your contacts have their phones available</li>
          <li>• Test the SOS feature in a safe environment first</li>
          <li>• Keep location services enabled for accurate alerts</li>
          <li>• Use voice command "Send SOS" for hands-free emergency alerts</li>
          <li>• Your exact location with Google Maps link will be automatically shared</li>
        </ul>
      </div>
    </div>
  );
}

export default EmergencySOS;