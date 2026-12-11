"""
Central terminology layer keyed by Society.client_type ('SOCIETY', 'HOSPITAL', 'OFFICE')
in English ('en') and Hindi ('hi').
Used across API responses, emails, PDFs, reports, and frontend screens.
"""

REQUIRED_TERM_KEYS = (
    'client',
    'admin',
    'requester',
    'unit',
    'place',
    'site',
    'staff',
    'roster',
    'inspection',
    'complaint',
    'coverage_board',
    'report',
)

TERMINOLOGY = {
    'SOCIETY': {
        'en': {
            'client': 'Society',
            'admin': 'Chairman',
            'requester': 'Member',
            'unit': 'Flat',
            'place': 'Wing',
            'site': 'Society Gate / Block',
            'staff': 'Housekeeping Staff',
            'roster': 'Shift Roster',
            'inspection': 'Society Inspection',
            'complaint': 'Resident Ticket',
            'coverage_board': 'Shift Coverage Board',
            'report': 'Monthly Society Report',
        },
        'hi': {
            'client': 'सोसायटी',
            'admin': 'चेयरमैन',
            'requester': 'सदस्य',
            'unit': 'फ्लैट',
            'place': 'विंग',
            'site': 'सोसायटी गेट / ब्लॉक',
            'staff': 'हाउसकीपिंग स्टाफ',
            'roster': 'शिफ्ट रोस्टर',
            'inspection': 'सोसायटी निरीक्षण',
            'complaint': 'निवासी शिकायत',
            'coverage_board': 'शिफ्ट कवरेज बोर्ड',
            'report': 'मासिक सोसायटी रिपोर्ट',
        },
    },
    'HOSPITAL': {
        'en': {
            'client': 'Hospital',
            'admin': 'Facility head',
            'requester': 'Ward in-charge',
            'unit': 'Ward',
            'place': 'Department',
            'site': 'Hospital Wing / Block',
            'staff': 'Sanitation & Hygiene Staff',
            'roster': '24x7 Shift Roster',
            'inspection': 'Hygiene Audit',
            'complaint': 'Department Request',
            'coverage_board': 'Hospital Coverage Board',
            'report': 'Monthly Hospital Hygiene Report',
        },
        'hi': {
            'client': 'अस्पताल',
            'admin': 'फैसिलिटी हेड',
            'requester': 'वार्ड इंचार्ज',
            'unit': 'वार्ड',
            'place': 'विभाग',
            'site': 'अस्पताल विंग / ब्लॉक',
            'staff': 'स्वच्छता एवं सैनिटेशन स्टाफ',
            'roster': '24x7 शिफ्ट रोस्टर',
            'inspection': 'स्वच्छता ऑडिट',
            'complaint': 'विभाग अनुरोध',
            'coverage_board': 'अस्पताल कवरेज बोर्ड',
            'report': 'मासिक अस्पताल स्वच्छता रिपोर्ट',
        },
    },
    'OFFICE': {
        'en': {
            'client': 'Company',
            'admin': 'Facility manager',
            'requester': 'Department head',
            'unit': 'Floor',
            'place': 'Zone',
            'site': 'Campus / Tower',
            'staff': 'Facility & Housekeeping Staff',
            'roster': 'Floor Shift Roster',
            'inspection': 'Floor Audit',
            'complaint': 'Zone Request',
            'coverage_board': 'Office Floor Board',
            'report': 'Monthly Facility Report',
        },
        'hi': {
            'client': 'कंपनी',
            'admin': 'फैसिलिटी मैनेजर',
            'requester': 'विभाग प्रमुख',
            'unit': 'मंजिल',
            'place': 'ज़ोन',
            'site': 'कैंपस / टावर',
            'staff': 'फैसिलिटी एवं हाउसकीपिंग स्टाफ',
            'roster': 'फ्लोर शिफ्ट रोस्टर',
            'inspection': 'फ्लोर ऑडिट',
            'complaint': 'ज़ोन अनुरोध',
            'coverage_board': 'ऑफिस फ्लोर बोर्ड',
            'report': 'मासिक फैसिलिटी रिपोर्ट',
        },
    },
    'RESTAURANT': {
        'en': {
            'client': 'Restaurant',
            'admin': 'Outlet Manager',
            'requester': 'Captain',
            'unit': 'Table',
            'place': 'Section',
            'site': 'Outlet / Kitchen',
            'staff': 'Kitchen & Service Staff',
            'roster': 'Shift Roster',
            'inspection': 'Kitchen Hygiene Audit',
            'complaint': 'Guest Issue',
            'coverage_board': 'Floor & Kitchen Board',
            'report': 'Daily Z-Report',
        },
        'hi': {
            'client': 'रेस्टोरेंट',
            'admin': 'आउटलेट मैनेजर',
            'requester': 'कैप्टन',
            'unit': 'टेबल',
            'place': 'सेक्शन',
            'site': 'आउटलेट / किचन',
            'staff': 'किचन एवं सर्विस स्टाफ',
            'roster': 'शिफ्ट रोस्टर',
            'inspection': 'किचन स्वच्छता ऑडिट',
            'complaint': 'अतिथि शिकायत',
            'coverage_board': 'फ्लोर एवं किचन बोर्ड',
            'report': 'दैनिक Z-रिपोर्ट',
        },
    },
    'HOTEL': {
        'en': {
            'client': 'Hotel',
            'admin': 'General Manager',
            'requester': 'Front Desk',
            'unit': 'Room',
            'place': 'Floor',
            'site': 'Property / Wing',
            'staff': 'Hospitality & Housekeeping Staff',
            'roster': 'Shift Roster',
            'inspection': 'Room Inspection',
            'complaint': 'Guest Request',
            'coverage_board': 'Property Floor Board',
            'report': 'Daily Property Report',
        },
        'hi': {
            'client': 'होटल',
            'admin': 'जनरल मैनेजर',
            'requester': 'फ्रंट डेस्क',
            'unit': 'कमरा',
            'place': 'मंजिल',
            'site': 'प्रॉपर्टी / विंग',
            'staff': 'हॉस्पिटैलिटी एवं हाउसकीपिंग स्टाफ',
            'roster': 'शिफ्ट रोस्टर',
            'inspection': 'कमरा निरीक्षण',
            'complaint': 'अतिथि अनुरोध',
            'coverage_board': 'प्रॉपर्टी फ्लोर बोर्ड',
            'report': 'दैनिक प्रॉपर्टी रिपोर्ट',
        },
    },
}


def get_terms(client_type='SOCIETY', lang='en'):
    """Return the terminology dictionary for the given client_type and language."""
    ct = (client_type or 'SOCIETY').upper()
    if ct not in TERMINOLOGY:
        ct = 'SOCIETY'
    lng = (lang or 'en').lower()
    if lng not in TERMINOLOGY[ct]:
        lng = 'en'
    return dict(TERMINOLOGY[ct][lng])

