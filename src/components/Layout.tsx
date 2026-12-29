function Layout({ children }: { children: preact.ComponentChildren }) {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-base-200 text-base-content">{children}</div>
  );
}

export default Layout;
