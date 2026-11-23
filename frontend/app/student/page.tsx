import React from "react";
import StudentView from "../../components/StudentView";

export const metadata = {
  title: "Student Portal | Digital Attendance",
  description: "View personal attendance ledger, subject percentages, and semester exam eligibility",
};

export default function StudentPage() {
  return <StudentView />;
}
