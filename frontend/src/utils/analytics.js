function categoryData(subs) {
  const obj = {};
  subs
    .filter((s) => s.status === "Active")
    .forEach(
      (s) => (obj[s.category] = (obj[s.category] || 0) + Number(s.monthly)),
    );
  return Object.entries(obj)
    .map(([name, value]) => ({
      name,
      value,
    }))
    .sort((a, b) => b.value - a.value);
}
export { categoryData };
