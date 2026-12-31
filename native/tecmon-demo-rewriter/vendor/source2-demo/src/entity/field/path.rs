#[derive(Clone, Copy, Debug, Eq, Hash, PartialEq)]
pub(crate) struct FieldPath {
    pub(crate) path: [u16; 7],
    pub(crate) last: usize,
}

impl Default for FieldPath {
    #[inline]
    fn default() -> Self {
        FieldPath {
            path: [u16::MAX, 0, 0, 0, 0, 0, 0],
            last: 0,
        }
    }
}

impl FieldPath {
    /// TecMon: same field? Paths read from a packet keep stale numbers behind `last`
    /// (`[92, 24]` with `last: 0` is field 92), so `==` misses fields that are already there.
    #[inline]
    pub(crate) fn same_field(&self, other: &FieldPath) -> bool {
        self.path[..=self.last] == other.path[..=other.last]
    }

    #[inline]
    pub(crate) fn push(&mut self, val: u16) {
        self.last += 1;
        self.path[self.last] = val;
    }

    #[inline]
    pub(crate) fn pop(&mut self, n: usize) {
        self.last -= n;
    }

    #[inline]
    pub(crate) fn inc(&mut self, n: usize, val: u16) {
        self.path[n] = self.path[n].wrapping_add(val)
    }

    #[inline]
    pub(crate) fn sub(&mut self, n: usize, val: u16) {
        self.path[n] = self.path[n].wrapping_sub(val)
    }

    #[inline]
    pub(crate) fn inc_curr(&mut self, val: u16) {
        self.path[self.last] = self.path[self.last].wrapping_add(val)
    }
}

#[cfg(test)]
mod tests {
    use super::FieldPath;

    fn path(path: [u16; 7], last: usize) -> FieldPath {
        FieldPath { path, last }
    }

    /// TecMon: the length of a weapon's attribute list was written twice, and CS2 then
    /// showed the default weapon without skin and stickers.
    #[test]
    fn stale_numbers_behind_the_end_do_not_matter() {
        let read = path([92, 24, 0, 0, 0, 0, 0], 0);
        assert!(read.same_field(&path([92, 0, 0, 0, 0, 0, 0], 0)));
        assert!(!read.same_field(&path([93, 24, 0, 0, 0, 0, 0], 0)));
        assert!(!read.same_field(&path([92, 24, 0, 0, 0, 0, 0], 1)));
    }
}
