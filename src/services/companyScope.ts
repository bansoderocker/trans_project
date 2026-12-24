let activeCompanyId: string | null = null;

export const setScopedCompanyId = (companyId: string | null) => {
  activeCompanyId = companyId;
};

export const getScopedCompanyId = () => activeCompanyId;

export const companyPath = (path: string) => {
  // Pages can be prerendered before Firebase auth and company selection resolve.
  // This sentinel stays under companies/ and is never rendered as active data.
  const companyId = activeCompanyId ?? "__no_active_company__";
  const cleanPath = path.replace(/^\/+|\/+$/g, "");
  return cleanPath ? `companies/${companyId}/${cleanPath}` : `companies/${companyId}`;
};
