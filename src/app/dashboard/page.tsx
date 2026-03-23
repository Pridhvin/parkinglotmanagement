'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import SlotCard from '@/components/SlotCard'
import ParkVehicleModal from '@/components/ParkVehicleModal'

export default function DashboardPage() {
  const supabase = createClient()
  const [slots, setSlots] = useState<any[]>([])
  const [activeRecords, setActiveRecords] = useState<any[]>([])
  const [vehicleCache, setVehicleCache] = useState<Record<string, any>>({})
  
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null)

  useEffect(() => {
    fetchData()

    const slotsChannel = supabase
      .channel('public:Parking_Slots:Dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Parking_Slots' }, () => {
        fetchData()
      })
      .subscribe()

    const recordsChannel = supabase
      .channel('public:Parking_Records:Dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Parking_Records' }, () => {
        fetchData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(slotsChannel)
      supabase.removeChannel(recordsChannel)
    }
  }, [])

  async function fetchData() {
    // Fetch Slots
    const { data: slotsData } = await supabase
      .from('Parking_Slots')
      .select('*')
      .order('id')
    
    if (slotsData) setSlots(slotsData)

    // Fetch Active Records
    const { data: recordsData } = await supabase
      .from('Parking_Records')
      .select('*')
      .is('exit_time', null)

    if (recordsData) {
      setActiveRecords(recordsData)
      
      // Fetch vehicles for occupied slots
      const vehicleIds = recordsData.map(r => r.vehicle_id).filter(Boolean)
      if (vehicleIds.length > 0) {
        const { data: vehiclesData } = await supabase
          .from('Vehicles')
          .select('*')
          .in('id', vehicleIds)
          
        if (vehiclesData) {
          const vCache: Record<string, any> = {}
          vehiclesData.forEach(v => {
            vCache[v.id] = v
          })
          setVehicleCache(vCache)
        }
      }
    }
  }

  const handleParkClick = (slotId: number) => {
    setSelectedSlotId(slotId)
    setIsModalOpen(true)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-emerald-50">Real-time Map</h2>
        <p className="text-slate-400 mt-1">Manage parking slots and vehicle assignments live.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {slots.map((slot) => {
          const activeRecord = activeRecords.find(r => r.slot_id === slot.id)
          const vehicle = activeRecord ? vehicleCache[activeRecord.vehicle_id] : null
          
          let displayPlate = null
          if (slot.is_occupied) {
            if (vehicle?.license_plate) {
              displayPlate = vehicle.license_plate
            } else if (activeRecord?.license_plate) {
              displayPlate = activeRecord.license_plate
            }
          }

          return (
            <SlotCard 
              key={slot.id} 
              slot={slot} 
              activeRecord={activeRecord}
              licensePlate={displayPlate}
              onPark={() => handleParkClick(slot.id)}
            />
          )
        })}
      </div>

      {isModalOpen && selectedSlotId && (
        <ParkVehicleModal 
          isOpen={isModalOpen} 
          onClose={() => {
            setIsModalOpen(false)
            setSelectedSlotId(null)
          }} 
          slotId={selectedSlotId} 
          onSuccess={fetchData}
        />
      )}
    </div>
  )
}
