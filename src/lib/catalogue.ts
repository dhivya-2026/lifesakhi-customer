/**
 * Central Customer Service Catalogue, Category Metadata & Dynamic 5-Step Booking Schemas.
 * Preserves canonical Supabase service IDs, verified pricing, GST rules & scope boundaries.
 */

export type ServiceDomainCategory =
  | "care-assistance"
  | "healthcare-support"
  | "travel-mobility"
  | "assisted-living-tech";

export interface DynamicFormField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "multiselect" | "boolean" | "date";
  required?: boolean;
  placeholder?: string;
  options?: string[];
  showWhen?: { field: string; equals: string | boolean };
}

export interface ServiceFormSchema {
  version?: string;
  sections?: {
    id: string;
    title: string;
    fields: DynamicFormField[];
  }[];
}

export interface CatalogueService {
  service_id: string;
  db_service_id: string; // Canonical ID in public.services
  category: ServiceDomainCategory;
  title: string;
  description: string;
  who_for: string[];
  operational_status: "operational" | "enquiry_only" | "coming_soon" | "temporarily_unavailable" | "inactive";
  starting_price_inr: number | null;
  pricing_unit: string;
  gst_applicable: boolean;
  requires_clinical_review: boolean;
  availability_note: string;
  cancellation_policy: string;
  inclusions: string[];
  exclusions: string[];
  required_info: string[];
  form_version?: string;
  form_schema: ServiceFormSchema;
}

export const SERVICE_CATEGORY_TABS: Array<{
  id: "all" | ServiceDomainCategory;
  label: string;
  subtitle: string;
}> = [
  { id: "all", label: "All Services", subtitle: "Complete LifeSakhi care, health, travel & tech directory" },
  { id: "care-assistance", label: "Care & Assistance", subtitle: "Elderly care, bedside support & family respite" },
  { id: "healthcare-support", label: "Healthcare Support", subtitle: "Licensed nursing, postnatal & newborn care" },
  { id: "travel-mobility", label: "Travel & Mobility", subtitle: "Railway, airport & door-to-door accompanied transit" },
  { id: "assisted-living-tech", label: "Assisted Living Tech", subtitle: "RPM, wearables & smart home safety consultations" },
];

export const DYNAMIC_SERVICE_SCHEMAS: Record<string, ServiceFormSchema> = {
  "elderly-care": {
    version: "v2.0",
    sections: [
      {
        id: "elderly_care_needs",
        title: "Elderly Care Profile & Daily Assistance",
        fields: [
          { key: "beneficiary_age", label: "Beneficiary Age (Years)", type: "number", required: true, placeholder: "e.g. 74" },
          {
            key: "living_arrangement",
            label: "Living Arrangement",
            type: "select",
            required: true,
            options: ["Living Alone", "Living With Spouse Only", "Joint Family Home", "Senior Living Community"],
          },
          {
            key: "mobility_level",
            label: "Mobility Level",
            type: "select",
            required: true,
            options: ["Independent", "Needs Walking Support", "Wheelchair Assisted", "Bedridden"],
          },
          {
            key: "daily_assistance",
            label: "Daily Assistance Requirements",
            type: "multiselect",
            required: true,
            options: [
              "Personal Hygiene & Bathing",
              "Medication Reminders",
              "Meal & Hydration Accompaniment",
              "Light Mobility & Walking",
              "Vitals Observation",
            ],
          },
          {
            key: "companionship_needs",
            label: "Companionship & Routine Needs",
            type: "select",
            required: false,
            options: ["Regular Conversation & Reading", "Dementia / Gentle Reassurance", "Post-Discharge Rest Supervision"],
          },
          {
            key: "shift_type",
            label: "Preferred Shift",
            type: "select",
            required: true,
            options: ["Day Shift (8–12h)", "Night Shift (12h)", "24-Hour Live-In"],
          },
          {
            key: "language_preference",
            label: "Preferred Language",
            type: "select",
            required: false,
            options: ["Tamil", "Kannada", "Telugu", "Malayalam", "Hindi", "English"],
          },
          {
            key: "medical_conditions",
            label: "Relevant Medical / Mobility Notes",
            type: "textarea",
            required: false,
            placeholder: "e.g. Arthritis, post-knee replacement, early memory loss",
          },
        ],
      },
    ],
  },
  "hospital-attendants": {
    version: "v2.0",
    sections: [
      {
        id: "hospital_ward_details",
        title: "Hospital Admission & Bedside Details",
        fields: [
          { key: "hospital_name", label: "Hospital Name", type: "text", required: true, placeholder: "e.g. Apollo / Manipal / Fortis" },
          { key: "department_ward", label: "Department / Ward / Room", type: "text", required: true, placeholder: "e.g. Orthopaedics Ward 4B" },
          {
            key: "admission_status",
            label: "Admission Status",
            type: "select",
            required: true,
            options: ["Currently Admitted", "Planned Admission", "Discharge / Post-Op Recovery"],
          },
          {
            key: "bedside_tasks",
            label: "Bedside Assistance Requirements",
            type: "multiselect",
            required: true,
            options: [
              "Patient Repositioning & Comfort",
              "Bathroom & Hygiene Accompaniment",
              "Pharmacy & Report Desk Runs",
              "Meal Feeding Assistance",
              "Family Shift Updates",
            ],
          },
          {
            key: "shift_type",
            label: "Shift Duration",
            type: "select",
            required: true,
            options: ["12-Hour Day", "12-Hour Night", "24-Hour Continuous"],
          },
          { key: "hospital_contact", label: "Hospital Bystander / Ward Desk Contact", type: "text", required: false, placeholder: "Optional bystander contact number" },
        ],
      },
    ],
  },
  "nursing-services": {
    version: "v2.0",
    sections: [
      {
        id: "clinical_nursing_scope",
        title: "Clinical Nursing Requirements & Safety Boundary",
        fields: [
          {
            key: "procedures",
            label: "Doctor-Prescribed Nursing Requirements",
            type: "multiselect",
            required: true,
            options: [
              "IV Infusion / Injections",
              "Sterile Surgical Wound Dressing",
              "Urinary Catheter / Ryles Tube Care",
              "Post-Op Vitals & Recovery Chart",
              "Nebulisation & Oxygen Monitoring",
            ],
          },
          {
            key: "qualification_required",
            label: "Preferred Clinical Qualification",
            type: "select",
            required: true,
            options: ["GNM Registered Nurse", "B.Sc Nursing Graduate"],
          },
          { key: "relevant_condition", label: "Relevant Medical Condition", type: "text", required: true, placeholder: "e.g. Post-CABG wound recovery" },
          { key: "has_prescription", label: "Confirm written doctor prescription will be shared before care starts", type: "boolean", required: true },
        ],
      },
    ],
  },
  "post-natal-care": {
    version: "v2.0",
    sections: [
      {
        id: "postnatal_newborn_details",
        title: "Mother & Newborn Support Details",
        fields: [
          {
            key: "delivery_type",
            label: "Delivery Details",
            type: "select",
            required: true,
            options: ["Normal Delivery", "C-Section Recovery", "Twins / Multiple Birth"],
          },
          { key: "delivery_date", label: "Date of Delivery (or Expected)", type: "date", required: false },
          { key: "baby_age_weeks", label: "Newborn Age (Weeks)", type: "number", required: false, placeholder: "e.g. 3" },
          {
            key: "mother_assistance",
            label: "Mother Assistance Requirements",
            type: "multiselect",
            required: true,
            options: ["Rest & Recovery Support", "Mobility & Comfort", "Nutrition & Hydration Support", "Night Vigil Relief"],
          },
          {
            key: "newborn_assistance",
            label: "Newborn Care Requirements",
            type: "multiselect",
            required: true,
            options: ["Gentle Baby Bath & Massage", "Swaddling & Soothing", "Feeding Burp Support", "Sleep Routine Observation"],
          },
        ],
      },
    ],
  },
  "family-respite": {
    version: "v2.0",
    sections: [
      {
        id: "respite_details",
        title: "Respite Care Scope",
        fields: [
          {
            key: "relief_reason",
            label: "Primary Care Need",
            type: "select",
            required: true,
            options: ["Family Caregiver Rest / Workday Cover", "Evening / Overnight Relief", "Travel or Outstation Family Cover"],
          },
          {
            key: "mobility_level",
            label: "Care Recipient Mobility",
            type: "select",
            required: true,
            options: ["Independent", "Needs Walking Support", "Wheelchair Assisted", "Bedridden"],
          },
          { key: "language_preference", label: "Preferred Language", type: "select", required: false, options: ["Tamil", "Kannada", "Telugu", "English", "Hindi"] },
        ],
      },
    ],
  },
  "travel-assistance": {
    version: "v2.0",
    sections: [
      {
        id: "travel_mobility_details",
        title: "Travel & Assisted Transit Details",
        fields: [
          { key: "travel_mode", label: "Travel Mode", type: "select", required: true, options: ["Cab / Home Transit", "Train / Railway", "Flight / Airport", "Local Errand / Clinic Visit"] },
          {
            key: "assistance_level",
            label: "Mobility & Assistance Level",
            type: "select",
            required: true,
            options: ["Light Companionship & Baggage Help", "Walking / Cane Support", "Wheelchair Escort Required"],
          },
          { key: "wheelchair_needed", label: "Wheelchair / Stretcher Escort Required", type: "boolean", required: false },
          { key: "travel_instructions", label: "Accompanying / Gate Instructions", type: "textarea", required: false },
        ],
      },
    ],
  },
  "railway-assistance": {
    version: "v2.0",
    sections: [
      {
        id: "railway_details",
        title: "Railway Station & Train Boarding Details",
        fields: [
          { key: "railway_station", label: "Primary Railway Station", type: "text", required: true, placeholder: "e.g. KSR Bengaluru / Chennai Central" },
          { key: "train_number", label: "Train Number & Name", type: "text", required: true, placeholder: "e.g. 12008 Shatabdi Express" },
          { key: "coach_berth", label: "Coach & Seat / Berth Number", type: "text", required: false, placeholder: "e.g. C3, Seat 42 (or pending charting)" },
          { key: "boarding_station", label: "Boarding Station", type: "text", required: false },
          { key: "destination_station", label: "Destination Station", type: "text", required: false },
          { key: "wheelchair_needed", label: "Platform Wheelchair & Porter Coordination", type: "boolean", required: false },
        ],
      },
    ],
  },
  "airport-assistance": {
    version: "v2.0",
    sections: [
      {
        id: "airport_details",
        title: "Airport Terminal & Flight Details",
        fields: [
          { key: "airport_name", label: "Airport & Terminal", type: "text", required: true, placeholder: "e.g. Kempegowda Airport T1 / T2" },
          { key: "flight_number", label: "Flight Number", type: "text", required: true, placeholder: "e.g. 6E 412" },
          { key: "direction", label: "Arrival or Departure", type: "select", required: true, options: ["Arrival Meet & Escort", "Departure Check-In Escort"] },
          { key: "luggage_assistance", label: "Cabin / Baggage Assistance Needed", type: "boolean", required: false },
          { key: "wheelchair_needed", label: "Airline Wheelchair Escort Coordination", type: "boolean", required: false },
        ],
      },
    ],
  },
  "pickup-drop": {
    version: "v2.0",
    sections: [
      {
        id: "pickup_drop_details",
        title: "Safe Pickup & Handover Requirements",
        fields: [
          { key: "trip_purpose", label: "Purpose of Trip", type: "select", required: true, options: ["Doctor / Diagnostic Visit", "Hospital Discharge Transit", "Family / Community Visit", "Safe Commute Accompaniment"] },
          { key: "mobility_level", label: "Mobility Support Needed", type: "select", required: true, options: ["Independent", "Walking Assistance", "Wheelchair Support"] },
          { key: "handover_person", label: "Receiving Family Contact at Drop", type: "text", required: true, placeholder: "Name & relation of receiving contact" },
        ],
      },
    ],
  },
  "assisted-living-technology": {
    version: "v2.0",
    sections: [
      {
        id: "tech_consultation_details",
        title: "Assisted Living Technology Assessment",
        fields: [
          {
            key: "tech_solution",
            label: "Primary Solution Interest",
            type: "multiselect",
            required: true,
            options: ["Wearable SOS Band", "Remote Patient Monitoring (RPM)", "Ambient Fall / Motion Sensors", "Connected Family Care Portal"],
          },
          { key: "property_type", label: "Residence Type", type: "select", required: true, options: ["Apartment / Flat", "Independent House", "Senior Living Community"] },
          { key: "connectivity", label: "Home Internet Availability", type: "select", required: true, options: ["Home Wi-Fi Available", "Mobile 4G/5G Only", "Requires Connectivity Assessment"] },
          { key: "install_preference", label: "Consultation Preference", type: "select", required: true, options: ["Phone / Video Assessment", "In-Home Engineering Visit"] },
        ],
      },
    ],
  },
};

export const MASTER_SERVICE_CATALOGUE: CatalogueService[] = [
  {
    service_id: "elderly-care",
    db_service_id: "elderly-care",
    category: "care-assistance",
    title: "Elderly Companionship & Daily Living",
    description: "Trained, police-verified female Saha companions supporting senior daily living, gentle mobility, oral medication reminders, and empathetic companionship at home.",
    who_for: ["Seniors living alone or with working families", "Seniors needing gentle walking & hygiene assistance", "Post-discharge seniors requiring attentive supervision"],
    operational_status: "operational",
    starting_price_inr: 1299,
    pricing_unit: "day",
    gst_applicable: true,
    requires_clinical_review: false,
    availability_note: "Operational in Bengaluru, Chennai, Hyderabad & Coimbatore (Day, Night & 24-Hr).",
    cancellation_policy: "Free cancellation or rescheduling up to 12 hours before shift start; priority 90-min cluster replacement protocol in active zones.",
    inclusions: ["Verified female Saha companion", "Mobility, meal & hygiene dignity support", "Oral medication reminders", "Daily WhatsApp family summary"],
    exclusions: ["Clinical injections, IV drips, catheterisation or sterile surgical dressing", "Domestic cooking/cleaning for non-beneficiary family members"],
    required_info: ["Beneficiary age & mobility status", "Preferred shift timing & home language", "Exact home address & emergency contact"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["elderly-care"],
  },
  {
    service_id: "hospital-attendants",
    db_service_id: "hospital-attendants",
    category: "care-assistance",
    title: "Hospital Bedside Assistance",
    description: "Dedicated ward and ICU recovery bedside vigilance ensuring your admitted loved one receives attentive personal comfort and continuous family coordination.",
    who_for: ["Inpatient hospital admissions", "Post-surgical recovery patients", "Busy or outstation families needing dependable ward support"],
    operational_status: "operational",
    starting_price_inr: 1499,
    pricing_unit: "day",
    gst_applicable: true,
    requires_clinical_review: false,
    availability_note: "12-hour Day/Night & 24-hour continuous bedside shifts across all 4 metro hubs.",
    cancellation_policy: "Reschedule seamlessly when surgery or discharge dates change prior to shift commencement.",
    inclusions: ["12h or 24h dedicated ward vigilance", "Patient repositioning & bathroom escort", "Pharmacy & test-desk runs", "Timely family status updates"],
    exclusions: ["Clinical nursing procedures managed by hospital nurses", "Signing hospital surgical/legal consent forms"],
    required_info: ["Hospital name & ward/room details", "Shift duration & inpatient comfort needs", "Hospital bystander contact"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["hospital-attendants"],
  },
  {
    service_id: "family-respite",
    db_service_id: "family-respite",
    category: "care-assistance",
    title: "Family Respite & Short-Term Relief",
    description: "Reliable short-term daytime or overnight relief care allowing primary family caregivers time for work, appointments, or essential rest.",
    who_for: ["Primary family caregivers needing planned relief", "Families travelling or attending medical appointments", "Temporary transition cover"],
    operational_status: "operational",
    starting_price_inr: 1099,
    pricing_unit: "day",
    gst_applicable: true,
    requires_clinical_review: false,
    availability_note: "Available in core sectors across Bengaluru, Chennai, Hyderabad & Coimbatore.",
    cancellation_policy: "Free cancellation or date modification up to 12 hours prior to shift start.",
    inclusions: ["Vetted relief companion", "Safety supervision & hydration support", "Routine handover log to family"],
    exclusions: ["Invasive medical interventions", "Unscheduled heavy domestic work"],
    required_info: ["Care recipient mobility & language", "Relief duration & routine instructions"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["family-respite"],
  },
  {
    service_id: "nursing-services",
    db_service_id: "nursing-services",
    category: "healthcare-support",
    title: "GNM / B.Sc Clinical Nursing Care",
    description: "Licensed Registered Nurses delivering doctor-prescribed clinical care at home, including sterile dressings, IV therapy monitoring, injections, and catheter care.",
    who_for: ["Patients discharged after surgery needing clinical procedures", "Chronic illness home clinical management", "Doctor-ordered IV/catheter/wound monitoring"],
    operational_status: "operational",
    starting_price_inr: 1999,
    pricing_unit: "day",
    gst_applicable: true,
    requires_clinical_review: true,
    availability_note: "Matched strictly to State Nursing Council registered GNM / B.Sc nurses after prescription review.",
    cancellation_policy: "Clinical review & confirmation completed before nurse dispatch; full refund on pre-dispatch cancellation.",
    inclusions: ["Registered GNM / B.Sc clinical nurse", "Strict aseptic procedure execution", "Prescription compliance & vitals chart"],
    exclusions: ["Procedures without valid written doctor prescription", "Non-nursing housekeeping duties"],
    required_info: ["Written doctor prescription / discharge summary", "Required clinical procedures", "Qualification preference"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["nursing-services"],
  },
  {
    service_id: "post-natal-care",
    db_service_id: "post-natal-care",
    category: "healthcare-support",
    title: "Postnatal & Newborn Support",
    description: "Gentle fourth-trimester maternal recovery care, resting night-vigil, and soothing newborn hygiene assistance supporting mothers and growing families.",
    who_for: ["New mothers recovering from normal or C-section delivery", "Nuclear families welcoming newborns", "Mothers needing overnight rest & baby soothing"],
    operational_status: "operational",
    starting_price_inr: 1999,
    pricing_unit: "day",
    gst_applicable: true,
    requires_clinical_review: false,
    availability_note: "Day & night maternal support schedules available across active South Indian clusters.",
    cancellation_policy: "Flexible start dates aligned around hospital delivery discharge timing.",
    inclusions: ["Mother rest & postnatal comfort support", "Gentle newborn bath, massage & soothing", "Hygiene, burp & night vigil support"],
    exclusions: ["NICU-grade intensive neonatal clinical care", "Unprescribed infant medication"],
    required_info: ["Delivery type & newborn age", "Mother & newborn care priorities", "Preferred shift timing"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["post-natal-care"],
  },
  {
    service_id: "railway-assistance",
    db_service_id: "railway-assistance",
    category: "travel-mobility",
    title: "Railway Station & Train Assistance",
    description: "Platform-to-coach or door-to-berth accompaniment, luggage coordination, wheelchair arrangement, and confirmed family handover for senior & women travellers.",
    who_for: ["Seniors travelling by train between metros", "Women travelling alone at early/late train timings", "Passengers needing coach boarding & porter coordination"],
    operational_status: "operational",
    starting_price_inr: 999,
    pricing_unit: "trip",
    gst_applicable: false,
    requires_clinical_review: false,
    availability_note: "Active around major rail terminals in Bengaluru, Chennai, Hyderabad & Coimbatore.",
    cancellation_policy: "Complimentary rescheduling for IRCTC train delays or coach updates.",
    inclusions: ["Station meet & coach-door escort", "Porter & wheelchair coordination", "Photo/message handover confirmation"],
    exclusions: ["Train ticket fare & railway porter statutory fees"],
    required_info: ["Railway station & train number", "Coach / berth details (when charted)", "Travel date & reporting time"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["railway-assistance"],
  },
  {
    service_id: "airport-assistance",
    db_service_id: "airport-assistance",
    category: "travel-mobility",
    title: "Airport Terminal & Flight Escort",
    description: "Trusted terminal departure check-in escort or arrival meet-and-greet through baggage claim to safe doorstep handover.",
    who_for: ["Elderly parents flying domestically or internationally", "Post-op patients requiring terminal support", "Women arriving on late-night flights"],
    operational_status: "operational",
    starting_price_inr: 999,
    pricing_unit: "trip",
    gst_applicable: false,
    requires_clinical_review: false,
    availability_note: "Operational across Bengaluru, Chennai, Hyderabad & Coimbatore airports.",
    cancellation_policy: "Dynamic flight-tracking window adjusts automatically for airline schedule delays.",
    inclusions: ["Arrival/departure terminal meet & escort", "Airline wheelchair & baggage assistance", "Verified family handover check"],
    exclusions: ["Airline tickets, parking tolls & cab fare"],
    required_info: ["Airport, terminal & flight number", "Arrival vs departure flow", "Luggage & wheelchair needs"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["airport-assistance"],
  },
  {
    service_id: "pickup-drop",
    db_service_id: "railway-airport-assistance",
    category: "travel-mobility",
    title: "Safe Pickup, Drop & Assisted Travel",
    description: "Reliable door-to-door accompaniment for hospital visits, diagnostic appointments, family events, or safe late-evening commutes.",
    who_for: ["Seniors attending clinic or diagnostic visits", "Women commuters seeking vetted companionship", "Hospital discharge home transit"],
    operational_status: "operational",
    starting_price_inr: 999,
    pricing_unit: "trip",
    gst_applicable: false,
    requires_clinical_review: false,
    availability_note: "Door-to-door trip windows scheduled across all core metro zones.",
    cancellation_policy: "Free reschedule or cancel up to 4 hours prior to pickup.",
    inclusions: ["Point-of-origin meet & companionship", "Clinic / appointment waiting support", "Confirmed safe drop handover"],
    exclusions: ["Commercial cab/fuel charges unless separately arranged"],
    required_info: ["Exact pickup & drop addresses", "Date, time & receiving contact person"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["pickup-drop"],
  },
  {
    service_id: "assisted-living-technology",
    db_service_id: "assisted-living-technology",
    category: "assisted-living-tech",
    title: "Assisted Living Technology Assessment",
    description: "Consultation & guided setup for Remote Patient Monitoring, Wearable 1-Touch SOS Bands, ambient safety sensors, and connected senior visibility.",
    who_for: ["Seniors living independently at home", "NRI / outstation children supporting ageing parents", "Families pairing human Saha care with safety telemetry"],
    operational_status: "enquiry_only",
    starting_price_inr: null,
    pricing_unit: "consultation",
    gst_applicable: false,
    requires_clinical_review: false,
    availability_note: "Consultations active across South India metros; selected devices deployed with technology partners.",
    cancellation_policy: "Free consultation scheduling — no upfront obligation.",
    inclusions: ["Home safety & connectivity assessment", "Solution matching (RPM, SOS, Ambient)", "Care coordination integration plan"],
    exclusions: ["Hardware purchase without assessment consultation"],
    required_info: ["Solution interest areas", "Residence type & internet connectivity"],
    form_schema: DYNAMIC_SERVICE_SCHEMAS["assisted-living-technology"],
  },
];

/**
 * Resolves any service slug coming from the Digital Presence (ApnaCare-main)
 * or Customer App directly into a canonical Master Catalogue entry.
 */
export function resolveCustomerService(slugOrId?: string | null): CatalogueService {
  const s = (slugOrId || "").trim().toLowerCase();
  const aliasMap: Record<string, string> = {
    "elderly-care": "elderly-care",
    "home-care-elderly": "elderly-care",
    "hospital-attendants": "hospital-attendants",
    "hospital-assistance": "hospital-attendants",
    "nursing-services": "nursing-services",
    "home-nursing": "nursing-services",
    "post-natal-care": "post-natal-care",
    "new-mom-support": "post-natal-care",
    "home-personal-care": "family-respite",
    "family-respite": "family-respite",
    "lifestyle-support": "family-respite",
    "travel-assistance": "pickup-drop",
    "women-drivers": "pickup-drop",
    pickup: "pickup-drop",
    drop: "pickup-drop",
    "pickup-drop": "pickup-drop",
    "railway-assistance": "railway-assistance",
    "airport-pickup": "airport-assistance",
    "airport-assistance": "airport-assistance",
    "railway-airport-assistance": "railway-assistance",
    "assisted-living-technology": "assisted-living-technology",
  };
  const targetId = aliasMap[s] || s;
  return (
    MASTER_SERVICE_CATALOGUE.find((item) => item.service_id === targetId || item.db_service_id === targetId) ||
    MASTER_SERVICE_CATALOGUE[0]
  );
}
