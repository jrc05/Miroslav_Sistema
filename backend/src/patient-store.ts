import { randomUUID } from 'node:crypto';
import { QueryTypes, type Sequelize } from 'sequelize';

export type PatientInput = { nombreCompleto: string; cui: string; telefonoPrincipal: string };
type PatientRow = PatientInput & { id: string; expediente: string; creadoEn: Date };

export interface PatientStore {
  create(patient: PatientInput, createdBy: string): Promise<PatientRow | undefined>;
  findById(id: string): Promise<PatientRow | undefined>;
}

const fields = `id, record_number::text AS expediente, full_name AS "nombreCompleto", cui,
  phone AS "telefonoPrincipal", created_at AS "creadoEn"`;

export function createPatientStore(database: Sequelize): PatientStore {
  return {
    async create(patient, createdBy) {
      const [row] = await database.query<PatientRow>(
        `INSERT INTO patients (id, full_name, cui, phone, created_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (cui) DO NOTHING
         RETURNING ${fields}`,
        { bind: [randomUUID(), patient.nombreCompleto, patient.cui, patient.telefonoPrincipal, createdBy], type: QueryTypes.SELECT },
      );
      return row;
    },

    async findById(id) {
      const [row] = await database.query<PatientRow>(
        `SELECT ${fields} FROM patients WHERE id = $1`,
        { bind: [id], type: QueryTypes.SELECT },
      );
      return row;
    },
  };
}
