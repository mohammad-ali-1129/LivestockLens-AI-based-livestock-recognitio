import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Filter,
  Plus,
  Binary,
  Activity,
  Edit2,
  Trash2,
  Archive,
  ChevronRight,
  ShieldCheck,
  Eye,
  AlertTriangle,
  X,
  CheckCircle2,
  LayoutGrid,
  List,
  Download,
} from 'lucide-react';
import { animalApi } from '../services/api/animalApi';
import { useAuth } from '../context/AuthContext';
import type { Animal } from '../types';

export const AnimalsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeFarmId, user } = useAuth();

  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedBreed, setSelectedBreed] = useState<string>('all');
  const [selectedSpecies, setSelectedSpecies] = useState<string>('all');
  const [selectedGender, setSelectedGender] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingAnimal, setEditingAnimal] = useState<Animal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Animal | null>(null);

  const [formTag, setFormTag] = useState('');
  const [formName, setFormName] = useState('');
  const [formRfid, setFormRfid] = useState('');
  const [formSpecies, setFormSpecies] = useState<'Cattle' | 'Buffalo' | 'Goat' | 'Sheep'>('Cattle');
  const [formBreed, setFormBreed] = useState('Gir');
  const [formGender, setFormGender] = useState<'Female' | 'Male'>('Female');
  const [formDob, setFormDob] = useState('');
  const [formWeight, setFormWeight] = useState('450');
  const [formAge, setFormAge] = useState('36');
  const [formMilk, setFormMilk] = useState('16');
  const [formPregnancy, setFormPregnancy] = useState('Non-Pregnant');
  const [formVaccination, setFormVaccination] = useState('Up to Date');
  const [formStatus, setFormStatus] = useState<Animal['status']>('healthy');
  const [formZone, setFormZone] = useState('North Paddock A');
  const [formNotes, setFormNotes] = useState('');
  const [formImageFile, setFormImageFile] = useState<File | null>(null);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearchQuery(q);
  }, [searchParams]);

  const loadAnimals = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await animalApi.getAnimals({
        farmId: activeFarmId || undefined,
        search: searchQuery || undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        breed: selectedBreed !== 'all' ? selectedBreed : undefined,
        species: selectedSpecies !== 'all' ? selectedSpecies : undefined,
        gender: selectedGender !== 'all' ? selectedGender : undefined,
        sortBy,
        page,
        limit: 12,
      });
      setAnimals(data.animals || []);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount || 0);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load animals.');
    } finally {
      setLoading(false);
    }
  }, [activeFarmId, searchQuery, selectedStatus, selectedBreed, selectedSpecies, selectedGender, sortBy, page]);

  useEffect(() => {
    loadAnimals();
  }, [loadAnimals]);

  const resetForm = () => {
    setFormTag('');
    setFormName('');
    setFormRfid('');
    setFormSpecies('Cattle');
    setFormBreed('Gir');
    setFormGender('Female');
    setFormDob('');
    setFormWeight('450');
    setFormAge('36');
    setFormMilk('16');
    setFormPregnancy('Non-Pregnant');
    setFormVaccination('Up to Date');
    setFormStatus('healthy');
    setFormZone('North Paddock A');
    setFormNotes('');
    setFormImageFile(null);
  };

  const handleAddAnimal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await animalApi.addAnimal({
        tagNumber: formTag.toUpperCase(),
        name: formName || formTag.toUpperCase(),
        rfidTag: formRfid || undefined,
        species: formSpecies,
        breed: formBreed,
        gender: formGender,
        dateOfBirth: formDob || undefined,
        weightKg: Number(formWeight),
        ageMonths: Number(formAge),
        milkYieldLitersPerDay: Number(formMilk),
        pregnancyStatus: formPregnancy,
        vaccinationStatus: formVaccination,
        healthStatus: formStatus,
        pastureZone: formZone,
        notes: formNotes,
        farmId: activeFarmId || undefined,
      });
      if (formImageFile && created.animal?.id) {
        await animalApi.uploadAnimalImage(created.animal.id, formImageFile);
      }
      setIsAddModalOpen(false);
      resetForm();
      loadAnimals();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleUpdateAnimal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnimal) return;
    try {
      await animalApi.updateAnimal(editingAnimal.id, {
        name: formName,
        species: formSpecies,
        breed: formBreed,
        gender: formGender,
        dateOfBirth: formDob || undefined,
        weightKg: Number(formWeight),
        ageMonths: Number(formAge),
        milkYieldLitersPerDay: Number(formMilk),
        pregnancyStatus: formPregnancy,
        vaccinationStatus: formVaccination,
        healthStatus: formStatus,
        pastureZone: formZone,
        notes: formNotes,
      });
      if (formImageFile) {
        await animalApi.uploadAnimalImage(editingAnimal.id, formImageFile);
      }
      setEditingAnimal(null);
      resetForm();
      loadAnimals();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleArchiveAnimal = async (animal: Animal) => {
    try {
      await animalApi.archiveAnimal(animal.id);
      loadAnimals();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await animalApi.deleteAnimal(deleteTarget.id);
      setDeleteTarget(null);
      loadAnimals();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const openEditModal = (animal: Animal) => {
    setEditingAnimal(animal);
    setFormTag(animal.tagNumber);
    setFormName(animal.name || animal.tagNumber);
    setFormRfid(animal.rfidTag);
    setFormSpecies(animal.species || 'Cattle');
    setFormBreed(animal.breed);
    setFormGender(animal.gender || 'Female');
    setFormDob(animal.dateOfBirth || '');
    setFormWeight(String(animal.weightKg));
    setFormAge(String(animal.ageMonths));
    setFormMilk(String(animal.milkYieldLitersPerDay));
    setFormPregnancy(animal.pregnancyStatus || 'Non-Pregnant');
    setFormVaccination(animal.vaccinationStatus || 'Up to Date');
    setFormStatus(animal.status);
    setFormZone(animal.pastureZone);
    setFormNotes(animal.notes || '');
    setFormImageFile(null);
  };

  const getStatusBadge = (status: Animal['status']) => {
    switch (status) {
      case 'healthy':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            Healthy
          </span>
        );
      case 'observation':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <Eye className="w-3.5 h-3.5" />
            Observation
          </span>
        );
      case 'critical':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/30">
            <AlertTriangle className="w-3.5 h-3.5" />
            Critical
          </span>
        );
    }
  };

  const canModify = user?.role === 'FARMER' || user?.role === 'ADMIN';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              HERD ANIMALS MANAGEMENT
            </h1>
            <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 px-2 py-0.5 rounded font-mono">
              {totalCount} REGISTERED
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            MongoDB-backed livestock registry, RFID telemetry, filters, and record export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => animalApi.exportCsv(activeFarmId)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0D1C2A] border border-[rgba(120,220,255,0.2)] text-xs font-semibold text-[#2DE2E6] hover:bg-[#2DE2E6]/10"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          {canModify && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase hover:opacity-95 shadow-[0_0_15px_rgba(45,226,230,0.25)]"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Animal</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs">{errorMsg}</div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="glass-panel p-4 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
        <div className="relative w-full xl:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search Tag, Name, RFID, Breed..."
            className="w-full glass-input rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Filter className="w-4 h-4 text-[#2DE2E6]" />
          <select
            value={selectedSpecies}
            onChange={(e) => {
              setSelectedSpecies(e.target.value);
              setPage(1);
            }}
            className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
          >
            <option value="all">All Species</option>
            <option value="Cattle">Cattle</option>
            <option value="Buffalo">Buffalo</option>
            <option value="Goat">Goat</option>
            <option value="Sheep">Sheep</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
          >
            <option value="all">All Statuses</option>
            <option value="healthy">Healthy</option>
            <option value="observation">Observation</option>
            <option value="critical">Critical</option>
          </select>

          <select
            value={selectedBreed}
            onChange={(e) => {
              setSelectedBreed(e.target.value);
              setPage(1);
            }}
            className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
          >
            <option value="all">All Breeds</option>
            <option value="Gir">Gir</option>
            <option value="Sahiwal">Sahiwal</option>
            <option value="Red Sindhi">Red Sindhi</option>
            <option value="Holstein Friesian">Holstein Friesian</option>
            <option value="Tharparkar">Tharparkar</option>
            <option value="Kankrej">Kankrej</option>
          </select>

          <select
            value={selectedGender}
            onChange={(e) => {
              setSelectedGender(e.target.value);
              setPage(1);
            }}
            className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
          >
            <option value="all">All Genders</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
          >
            <option value="createdAt">Newest First</option>
            <option value="tagNumber">Tag Number</option>
            <option value="healthScore">Health Score</option>
            <option value="milkYieldLitersPerDay">Milk Yield</option>
          </select>

          <div className="flex bg-[#07111D] p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg ${viewMode === 'table' ? 'bg-[#0D1C2A] text-[#2DE2E6]' : 'text-slate-400'}`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-[#0D1C2A] text-[#2DE2E6]' : 'text-slate-400'}`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Table or Grid View */}
      {loading ? (
        <div className="glass-panel p-12 rounded-2xl text-center text-xs text-slate-400 font-mono">
          LOADING HERD RECORDS FROM MONGODB...
        </div>
      ) : viewMode === 'table' ? (
        <div className="glass-panel rounded-2xl border border-[rgba(120,220,255,0.12)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#0B1724]/90 text-slate-400 font-mono uppercase text-[10px] tracking-wider border-b border-[rgba(120,220,255,0.1)]">
                  <th className="p-4">Animal & RFID</th>
                  <th className="p-4">Species / Breed</th>
                  <th className="p-4">Gender / Age / Weight</th>
                  <th className="p-4">Health Score</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Pasture Zone</th>
                  <th className="p-4">Milk Yield</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {animals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      No livestock records matched your filters.
                    </td>
                  </tr>
                ) : (
                  animals.map((animal) => (
                    <tr
                      key={animal.id}
                      className="hover:bg-[#0D1C2A]/60 transition-colors cursor-pointer group"
                      onClick={() => navigate(`/animals/${animal.id}`)}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {animal.imageUrl ? (
                            <img src={animal.imageUrl} alt={animal.tagNumber} className="w-10 h-10 rounded-xl object-cover border border-slate-700" />
                          ) : (
                            <div className="p-2 rounded-xl bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30">
                              <Binary className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-white text-sm group-hover:text-[#2DE2E6]">{animal.tagNumber}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{animal.name} • {animal.rfidTag}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-200">{animal.breed}</p>
                        <p className="text-[10px] text-slate-400">{animal.species || 'Cattle'}</p>
                      </td>
                      <td className="p-4 text-slate-300">
                        {animal.gender || 'Female'} • {animal.ageMonths}m • {animal.weightKg} kg
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <Activity className="w-3.5 h-3.5 text-[#2DE2E6]" />
                          <span className="font-bold text-white">{animal.healthScore}%</span>
                        </div>
                      </td>
                      <td className="p-4">{getStatusBadge(animal.status)}</td>
                      <td className="p-4 text-slate-300">{animal.pastureZone}</td>
                      <td className="p-4 font-mono text-[#2DE2E6] font-bold">{animal.milkYieldLitersPerDay} L/d</td>
                      <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(animal)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                            title="Edit Animal"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {canModify && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleArchiveAnimal(animal)}
                                className="p-1.5 rounded-lg bg-amber-950/40 hover:bg-amber-900/50 text-amber-400 border border-amber-500/30"
                                title="Archive Animal"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(animal)}
                                className="p-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-500/30"
                                title="Delete Permanently"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(`/animals/${animal.id}`)}
                            className="p-1.5 rounded-lg bg-[#2DE2E6]/10 text-[#2DE2E6] hover:bg-[#2DE2E6]/20"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {animals.map((animal) => (
            <div
              key={animal.id}
              onClick={() => navigate(`/animals/${animal.id}`)}
              className="glass-card p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={animal.imageUrl || '/images/cow_gir.jpg'}
                    alt={animal.tagNumber}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-700"
                  />
                  <div>
                    <h3 className="font-bold text-white text-sm">{animal.tagNumber}</h3>
                    <p className="text-[11px] text-slate-400">{animal.breed} • {animal.gender}</p>
                  </div>
                </div>
                {getStatusBadge(animal.status)}
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono bg-[#07111D]/70 p-2.5 rounded-xl">
                <div>
                  <span className="text-[10px] text-slate-400 block">Health</span>
                  <span className="text-[#2DE2E6] font-bold">{animal.healthScore}%</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Weight</span>
                  <span className="text-white">{animal.weightKg} kg</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Milk</span>
                  <span className="text-emerald-400">{animal.milkYieldLitersPerDay} L/d</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg bg-[#0D1C2A] border border-slate-800 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg bg-[#0D1C2A] border border-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {(isAddModalOpen || editingAnimal) && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl p-6 rounded-3xl border border-[#2DE2E6]/40 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingAnimal(null);
              }}
              className="absolute top-5 right-5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-display text-lg font-bold text-white mb-4">
              {editingAnimal ? `Edit Animal (${editingAnimal.tagNumber})` : 'Register New Livestock'}
            </h3>

            <form onSubmit={editingAnimal ? handleUpdateAnimal : handleAddAnimal} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Tag Number</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingAnimal)}
                    value={formTag}
                    onChange={(e) => setFormTag(e.target.value)}
                    placeholder="COW-1200"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Animal Name</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ganga"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Species</label>
                  <select
                    value={formSpecies}
                    onChange={(e) => setFormSpecies(e.target.value as any)}
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                  >
                    <option value="Cattle">Cattle</option>
                    <option value="Buffalo">Buffalo</option>
                    <option value="Goat">Goat</option>
                    <option value="Sheep">Sheep</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Breed</label>
                  <input
                    type="text"
                    required
                    value={formBreed}
                    onChange={(e) => setFormBreed(e.target.value)}
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Gender</label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value as any)}
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Weight (kg)</label>
                  <input type="number" value={formWeight} onChange={(e) => setFormWeight(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Age (months)</label>
                  <input type="number" value={formAge} onChange={(e) => setFormAge(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Milk Yield (L/d)</label>
                  <input type="number" step="0.1" value={formMilk} onChange={(e) => setFormMilk(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Health Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                  >
                    <option value="healthy">Healthy</option>
                    <option value="observation">Observation</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Pasture Zone</label>
                  <input type="text" value={formZone} onChange={(e) => setFormZone(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Pregnancy Status</label>
                  <input type="text" value={formPregnancy} onChange={(e) => setFormPregnancy(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Upload Photo</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setFormImageFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Notes</label>
                <textarea rows={2} value={formNotes} onChange={(e) => setFormNotes(e.target.value)} className="w-full glass-input rounded-xl p-2.5 text-xs text-white" />
              </div>

              <button
                type="submit"
                className="w-full py-3 mt-2 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{editingAnimal ? 'Save Changes' : 'Register Animal'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-red-500/40 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Confirm Permanent Deletion</h3>
            <p className="text-xs text-slate-300">
              Are you sure you want to permanently delete <span className="font-bold text-red-400">{deleteTarget.tagNumber}</span>? Consider archiving instead to preserve historical records.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
