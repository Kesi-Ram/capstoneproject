
import { BMO, LMO, ITSS, ADMIN } from "../../data/sarfOptions";

function formatDateTime(value) {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function Detail({ label, children }) {
  return (
    <div className="ps-detail">
      <strong>{label}:</strong>
      <span>{children || "—"}</span>
    </div>
  );
}

function Signature({ title }) {
  return (
    <div className="ps-signature">
      <div className="ps-signature-line"></div>
      <span>{title}</span>
      <small>Signature over printed name / Date</small>
    </div>
  );
}

function describeOptions(options, selected, data) {
  if (!Array.isArray(selected)) {
    return [];
  }

  return options
    .filter((option) => {
      const value = typeof option === "string"
        ? option
        : option.value;

      return selected.includes(value);
    })
    .map((option) => {
      if (typeof option === "string") {
        return option;
      }

      return [
        option.before,
        option.qty ? data[option.qty] : "",
        option.label,
        option.text ? data[option.text] : ""
      ].filter(Boolean).join(" ");
    });
}

export default function PrintableSARF({ request }) {
  const data = request.data || {};

  const supportSections = [
    {
      key: "bmo",
      title: "BMO Support",
      options: BMO,
      selected: data.bmo,
      approver: "Personnel In-Charge"
    },
    {
      key: "lmo",
      title: "LMO Support",
      options: LMO,
      selected: data.lmo,
      approver: "Head, LMO"
    },
    {
      key: "itss",
      title: "ITSS Support",
      options: ITSS,
      selected: data.itss,
      approver: "Director, ITSS"
    },
    {
      key: "admin",
      title: "Administrative Support",
      options: ADMIN,
      selected: data.admin,
      approver: "VP for Admin. and Acad. Services"
    }
  ];

  function hasRequirements(section) {
    const selected = Array.isArray(section.selected)
      ? section.selected.length > 0
      : false;

    const other = String(
      data[`${section.key}OtherRequirements`] || ""
    ).trim();

    if (selected || other) {
      return true;
    }

    if (section.key === "admin" && data.greenBoardText) {
      return true;
    }

    return false;
  }

  const applicableSupport = supportSections.filter(hasRequirements);

  return (
    <article className="printable-sarf" id="printable-sarf">
      <header className="ps-header">
        <h2>UNIVERSITY OF THE CORDILLERAS</h2>
        <h3>STUDENT ACTIVITY REQUEST FORM</h3>
        <p>On-Campus Activities</p>
      </header>

      <div className="ps-identifiers">
        <span>
          <strong>Request ID:</strong>{" "}
          REQ-{String(request.id).padStart(6, "0")}
        </span>

        <span>
          <strong>SARF Control No.:</strong>{" "}
          {request.control_number || "________________"}
        </span>
      </div>

      <section className="ps-section">
        <h3>Activity Information</h3>

        <Detail label="College">{data.college}</Detail>
        <Detail label="Type of Activity">{data.activityType}</Detail>
        <Detail label="Organization / Office / College">
          {data.organization}
        </Detail>
        <Detail label="Title of Activity">{data.title}</Detail>
        <Detail label="Nature of Activity">{data.nature}</Detail>

        <Detail label="Facility / Venue">
          {request.facility_name ||
            data.venue ||
            (data.facilityId ? `Facility ID ${data.facilityId}` : "")}
        </Detail>

        <Detail label="Activity Start">
          {formatDateTime(data.start)}
        </Detail>

        <Detail label="Activity End">
          {formatDateTime(data.end)}
        </Detail>
      </section>

      <section className="ps-section">
        <h3>Participants and Budget</h3>

        <Detail label="Participants">
          {Array.isArray(data.participants)
            ? data.participants.join(", ")
            : data.participants}
        </Detail>

        <Detail label="Estimated Participants">
          {data.participantsTotal}
        </Detail>

        <Detail label="Source of Budget">
          {data.budgetSource}
        </Detail>

        <Detail label="Estimated Budget">
          {data.budget ? `PHP ${data.budget}` : ""}
        </Detail>
      </section>

      <section className="ps-section">
        <h3>Person In-Charge</h3>

        <Detail label="Name">{data.personName}</Detail>
        <Detail label="Designation">{data.personDesignation}</Detail>
        <Detail label="Contact Number">{data.personContact}</Detail>
        <Detail label="Email">{data.personEmail}</Detail>
      </section>

      <section className="ps-section">
        <h3>Required Signatures</h3>

        <div className="ps-signatures">
          <Signature title="President / Organizer" />
          <Signature title="Adviser / Coordinator" />
          <Signature title="Academic Dean / Program Chair" />
          <Signature title="VP for Academics and Research" />
          <Signature title="Campus Facilities, Planning & Development Officer" />
        </div>
      </section>

      {applicableSupport.map((section) => {
        const items = describeOptions(
          section.options,
          section.selected,
          data
        );

        return (
          <section
            key={section.key}
            className="ps-section ps-support"
          >
            <h3>{section.title}</h3>

            {items.length > 0 && (
              <div>
                <strong>Requested Support:</strong>

                <ul>
                  {items.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {section.key === "bmo" && data.bmoVenue && (
              <Detail label="Venue">{data.bmoVenue}</Detail>
            )}

            {data[`${section.key}OtherRequirements`] && (
              <Detail label="Other Requirements">
                {data[`${section.key}OtherRequirements`]}
              </Detail>
            )}

            {data[`${section.key}Remarks`] && (
              <Detail label="Remarks">
                {data[`${section.key}Remarks`]}
              </Detail>
            )}

            {section.key === "admin" && data.greenBoardText && (
              <Detail label="Green Board Posting">
                {data.greenBoardText}
              </Detail>
            )}

            <div className="ps-signatures">
              <Signature title={section.approver} />
            </div>
          </section>
        );
      })}
    </article>
  );
}
