import React, { Suspense } from "react";
import FacultyView from "../../components/FacultyView";

export const metadata = {
  title: "Faculty Portal | Digital Attendance",
  description: "Manage attendance for assigned subjects with multi-angle classroom face recognition",
};

export default function FacultyPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-zinc-500">Loading Faculty Portal...</div>}>
      <FacultyView />
    </Suspense>
  );
}
