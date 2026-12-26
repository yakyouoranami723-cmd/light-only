export function getWorkspaceAccess({ hasProfile, membershipStatus }) {
  const personalWorkspace = Boolean(hasProfile);
  return {
    personalWorkspace,
    clubWorkspace: personalWorkspace && membershipStatus === "active"
  };
}


export function canUseAiChat({ membershipStatus }) {
  return membershipStatus === "active";
}
